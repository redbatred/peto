/**
 * WhatsApp-style chat notification actions: reply inline or mark as read straight
 * from the notification, WITHOUT opening the app.
 *
 * How it works across platforms (per Expo docs):
 *  - The push carries `categoryId: 'message'` (set by the server) and we register
 *    that category with two actions (`reply` = text input, `mark_read` = button),
 *    both `opensAppToForeground: false` so acting on them never launches the UI.
 *  - Android: when the app is backgrounded/terminated, the action is delivered to
 *    a background task (`registerTaskAsync`) that runs our JS headlessly.
 *  - iOS (and any foreground case): the action is delivered to a
 *    `addNotificationResponseReceivedListener`.
 *  Both paths funnel into `handleMessageResponse`.
 *
 * Headless constraint: in the background task the React tree (and the zustand auth
 * stores) are NOT mounted, so we read the persisted tokens directly from
 * SecureStore and talk to the API with a tiny self-contained fetch that refreshes
 * on 401. `audience` (sent in the push data) tells us which account + chat
 * endpoint the notification belongs to.
 *
 * This module is imported for its side effects (it defines + registers the task
 * and the listener at module scope) from app/_layout.tsx, which loads early.
 */
import { AppState, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import * as SecureStore from 'expo-secure-store';
import i18n from 'i18next';
import { API_BASE_URL } from '@/lib/config';

export const MESSAGE_CATEGORY = 'message';
const ACTION_REPLY = 'reply';
const ACTION_MARK_READ = 'mark_read';
const BACKGROUND_TASK = 'peto-message-action';
// Must match ANDROID_CHANNEL_ID in registerPushNotifications.ts (kept local to
// avoid an import cycle: registerPushNotifications imports ensureMessageCategory).
const ANDROID_CHANNEL = 'peto-default';

type Audience = 'user' | 'business';

// Persisted zustand stores (see authStore.ts / businessAuthStore.ts). The JSON is
// `{ state: { accessToken, refreshToken, ... }, version }`.
const STORE_KEY: Record<Audience, string> = { user: 'peto-auth', business: 'peto-biz-auth-v3' };
const REFRESH_PATH: Record<Audience, string> = { user: '/auth/refresh', business: '/business/auth/refresh' };
const CHAT_BASE: Record<Audience, string> = { user: '/chat', business: '/business/chat' };

/**
 * Registers the interactive `message` category. Safe to call repeatedly; called
 * at startup once notifications are set up. Localised with the app's locale.
 */
export async function ensureMessageCategory(): Promise<void> {
  try {
    // On Android the inline actions are serviced by the background task, so only
    // advertise them when expo-task-manager is actually available in this build.
    // (Guards an OTA landing on an older build without the native module: it
    // simply keeps plain notifications instead of showing dead action buttons.)
    // iOS services the actions via the JS response listener, no task needed.
    if (Platform.OS === 'android' && !(await TaskManager.isAvailableAsync().catch(() => false))) {
      return;
    }
    await Notifications.setNotificationCategoryAsync(MESSAGE_CATEGORY, [
      {
        identifier: ACTION_REPLY,
        buttonTitle: i18n.t('chat.notifReply'),
        textInput: {
          submitButtonTitle: i18n.t('chat.notifSend'),
          placeholder: i18n.t('chat.notifReplyPlaceholder'),
        },
        options: { opensAppToForeground: false },
      },
      {
        identifier: ACTION_MARK_READ,
        buttonTitle: i18n.t('chat.notifMarkRead'),
        options: { opensAppToForeground: false },
      },
    ]);
  } catch {
    // Categories are best-effort; a failure just means no inline actions.
  }
}

// ── Headless auth + API ──────────────────────────────────────────────────────

interface Persisted {
  access?: string;
  refresh?: string;
  raw?: { state?: Record<string, unknown> } & Record<string, unknown>;
}

async function readPersisted(aud: Audience): Promise<Persisted> {
  try {
    const json = await SecureStore.getItemAsync(STORE_KEY[aud]);
    if (!json) return {};
    const raw = JSON.parse(json) as Persisted['raw'];
    const state = (raw?.state ?? {}) as Record<string, unknown>;
    return {
      access: typeof state.accessToken === 'string' ? state.accessToken : undefined,
      refresh: typeof state.refreshToken === 'string' ? state.refreshToken : undefined,
      raw,
    };
  } catch {
    return {};
  }
}

async function persistAccess(aud: Audience, raw: Persisted['raw'], accessToken: string): Promise<void> {
  try {
    const next = { ...(raw ?? {}), state: { ...((raw?.state as object) ?? {}), accessToken } };
    await SecureStore.setItemAsync(STORE_KEY[aud], JSON.stringify(next));
  } catch {
    // Non-fatal: the in-memory request still used the fresh token.
  }
}

async function refreshAccess(aud: Audience, refreshToken: string): Promise<string | null> {
  try {
    const res = await fetch(`${API_BASE_URL}${REFRESH_PATH[aud]}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { accessToken?: string };
    return data.accessToken ?? null;
  } catch {
    return null;
  }
}

/** Authenticated request for the headless context. Retries once after a 401 refresh. */
async function authedFetch(aud: Audience, path: string, init: RequestInit): Promise<boolean> {
  const { access, refresh, raw } = await readPersisted(aud);
  if (!access) return false;

  const call = (tok: string) =>
    fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tok}` },
    });

  let res = await call(access);
  if (res.status === 401 && refresh) {
    const fresh = await refreshAccess(aud, refresh);
    if (fresh) {
      await persistAccess(aud, raw, fresh);
      res = await call(fresh);
    }
  }
  return res.ok;
}

// ── Action handling ──────────────────────────────────────────────────────────

interface ChatPushData {
  type?: string;
  title?: string;
  body?: string;
  screen?: string;
  conversationId?: string;
  audience?: Audience;
}

/**
 * Pulls our push data out of a background-task payload. A received notification
 * exposes it as `data.dataString` (JSON) per Expo; some shapes nest it under
 * `data.body`. An action response carries it at notification.request.content.data.
 */
function extractPushData(payload: unknown): ChatPushData {
  const p = payload as Record<string, any>;
  const fromResponse = p?.notification?.request?.content?.data;
  if (fromResponse && typeof fromResponse === 'object') return fromResponse as ChatPushData;
  const d = (p?.data ?? {}) as Record<string, unknown>;
  for (const key of ['dataString', 'body']) {
    const raw = d[key];
    if (typeof raw === 'string') {
      try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed as ChatPushData;
      } catch {
        /* not JSON; fall through */
      }
    }
  }
  return d as ChatPushData;
}

/**
 * Presents a LOCAL notification carrying the interactive category. This is how
 * Android shows inline reply / mark-as-read in the background: a data-only push
 * arrives, the background task runs this, and the locally-presented notification
 * renders the actions (which remote pushes can't do on Android in the background).
 * Skipped while the app is foregrounded - the in-app realtime UI handles it.
 */
async function presentLocalChatNotification(data: ChatPushData): Promise<void> {
  if (!data.conversationId) return;
  if (AppState.currentState === 'active') return;
  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: data.title ?? 'New message',
        body: data.body ?? '',
        data: { screen: 'chat', conversationId: data.conversationId, audience: data.audience ?? 'user' },
        categoryIdentifier: MESSAGE_CATEGORY,
        sound: 'default',
      },
      trigger: { channelId: ANDROID_CHANNEL },
    });
  } catch {
    /* best-effort */
  }
}

// On Android-backgrounded the same response can reach both the task and the JS
// listener in one runtime; dedupe so we never send a reply twice. Bounded set.
const handled = new Set<string>();

/** Shared handler for both the background task and the foreground/iOS listener. */
async function handleMessageResponse(response: Notifications.NotificationResponse): Promise<void> {
  const action = response.actionIdentifier;
  if (action !== ACTION_REPLY && action !== ACTION_MARK_READ) return;

  const content = response.notification?.request?.content;
  const data = (content?.data ?? {}) as ChatPushData;
  if (data.screen !== 'chat' || !data.conversationId) return;

  const dedupeKey = `${response.notification?.request?.identifier ?? data.conversationId}:${action}:${response.userText ?? ''}`;
  if (handled.has(dedupeKey)) return;
  handled.add(dedupeKey);
  if (handled.size > 50) handled.delete(handled.values().next().value as string);

  const aud: Audience = data.audience === 'business' ? 'business' : 'user';
  const base = `${CHAT_BASE[aud]}/conversations/${data.conversationId}/messages`;

  try {
    if (action === ACTION_REPLY) {
      const text = (response.userText ?? '').trim();
      if (!text) return;
      await authedFetch(aud, base, { method: 'POST', body: JSON.stringify({ body: text }) });
    } else {
      // GETting the thread marks the other side's messages read (server-side).
      await authedFetch(aud, base, { method: 'GET' });
    }
  } finally {
    // Clear the notification once acted on, like WhatsApp does.
    const id = response.notification?.request?.identifier;
    if (id) await Notifications.dismissNotificationAsync(id).catch(() => undefined);
  }
}

// ── Registration (module scope, runs on early import) ─────────────────────────

// Android delivers background/terminated action taps to this task.
try {
  TaskManager.defineTask(BACKGROUND_TASK, async ({ data, error }) => {
    if (error || !data) return;
    if (typeof data === 'object' && 'actionIdentifier' in data) {
      // The user tapped an inline action (reply / mark as read).
      await handleMessageResponse(data as Notifications.NotificationResponse);
      return;
    }
    // A received data-only chat push: present a local notification that DOES
    // render the inline actions (the whole point of the data-only round-trip).
    const payload = extractPushData(data);
    if (payload.type === 'chat_message') {
      await presentLocalChatNotification(payload);
    }
  });
  void Notifications.registerTaskAsync(BACKGROUND_TASK).catch(() => undefined);
} catch {
  // expo-task-manager native module absent (e.g. an OTA to an older build):
  // inline reply just won't fire until a build that includes it.
}

// iOS background + every foreground case comes through the JS listener.
Notifications.addNotificationResponseReceivedListener((response) => {
  void handleMessageResponse(response);
});
