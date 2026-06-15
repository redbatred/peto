/**
 * WhatsApp-style chat notification actions: reply inline or mark as read straight
 * from the notification, WITHOUT opening the app.
 *
 * Platform split (expo-notifications can't render actions for remote pushes in the
 * Android background - a known limitation - so Android goes through Notifee):
 *
 *  iOS: the server sends a normal push carrying the 'message' category. iOS
 *  renders the actions natively in every state; taps arrive at
 *  `addNotificationResponseReceivedListener` -> handleMessageResponse.
 *
 *  Android: the server sends a SILENT data-only push. The expo background task
 *  (`registerTaskAsync`) receives it - even when terminated - and presents the
 *  notification via NOTIFEE, which DOES render action buttons in every state.
 *  Action taps arrive at notifee's background/foreground event handlers ->
 *  handleNotifeeAction.
 *
 * Headless constraint: in the background neither the React tree nor the zustand
 * auth stores are mounted, so we read tokens straight from SecureStore and use a
 * tiny self-contained fetch that refreshes on 401. `audience` (in the push data)
 * says which account + chat endpoint the notification belongs to.
 *
 * Imported for side effects (registers the task + listeners at module scope) from
 * app/_layout.tsx, which loads early - required for headless/background delivery.
 */
import { AppState, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import * as SecureStore from 'expo-secure-store';
import notifee, {
  AndroidImportance,
  AndroidStyle,
  AndroidVisibility,
  EventType,
  type Event as NotifeeEvent,
} from '@notifee/react-native';
import i18n from 'i18next';
import { API_BASE_URL } from '@/lib/config';
import { setAppBadge } from '@/lib/notifications/badge';
import { isActiveConversation } from '@/lib/notifications/activeConversation';

export const MESSAGE_CATEGORY = 'message';
const ACTION_REPLY = 'reply';
const ACTION_MARK_READ = 'mark_read';
const BACKGROUND_TASK = 'peto-message-action';
// Bump the id to escape an older channel locked with weaker settings (Android
// channels are immutable after creation) so sound + heads-up are guaranteed.
const NOTIFEE_CHANNEL = 'peto-messages-v2';

type Audience = 'user' | 'business';

// Persisted zustand stores (see authStore.ts / businessAuthStore.ts). The JSON is
// `{ state: { accessToken, refreshToken, ... }, version }`.
const STORE_KEY: Record<Audience, string> = { user: 'peto-auth', business: 'peto-biz-auth-v3' };
const REFRESH_PATH: Record<Audience, string> = { user: '/auth/refresh', business: '/business/auth/refresh' };
const CHAT_BASE: Record<Audience, string> = { user: '/chat', business: '/business/chat' };

interface ChatPushData {
  type?: string;
  title?: string;
  body?: string;
  screen?: string;
  conversationId?: string;
  audience?: Audience;
  /** Recipient's total unread count, for the app-icon badge (string in transit). */
  unreadTotal?: string;
}

// ── Channel + category registration ──────────────────────────────────────────

/** Notifee channel for chat messages (Android). Mirrors the peto-default config. */
async function ensureNotifeeChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  try {
    await notifee.createChannel({
      id: NOTIFEE_CHANNEL,
      name: 'Messages',
      importance: AndroidImportance.HIGH, // HIGH = heads-up; the max for channels
      sound: 'default',
      vibration: true,
      visibility: AndroidVisibility.PUBLIC,
    });
    // Remove the earlier message channel left behind by an id bump (channels are
    // immutable, so we escape the old one rather than edit it) to avoid showing
    // two "Messages" entries in the system notification settings.
    await notifee.deleteChannel('peto-messages').catch(() => undefined);
  } catch {
    /* best-effort */
  }
}

/**
 * Sets up chat notification actions for this platform. Called at startup.
 * Android: create the Notifee channel (Notifee provides the action buttons).
 * iOS: register the native interactive category. Localised with the app locale.
 */
export async function ensureMessageCategory(): Promise<void> {
  if (Platform.OS === 'android') {
    await ensureNotifeeChannel();
    return;
  }
  try {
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
    /* best-effort */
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
    /* non-fatal: the request still used the fresh token */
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

/** Performs the reply / mark-read API call for a chat conversation. */
async function runChatAction(
  action: typeof ACTION_REPLY | typeof ACTION_MARK_READ,
  data: ChatPushData,
  replyText: string,
): Promise<void> {
  if (!data.conversationId) return;
  const aud: Audience = data.audience === 'business' ? 'business' : 'user';
  const base = `${CHAT_BASE[aud]}/conversations/${data.conversationId}/messages`;
  if (action === ACTION_REPLY) {
    const text = replyText.trim();
    if (!text) return;
    await authedFetch(aud, base, { method: 'POST', body: JSON.stringify({ body: text }) });
  } else {
    // GETting the thread marks the other side's messages read (server-side).
    await authedFetch(aud, base, { method: 'GET' });
  }
}

// ── Android: present via Notifee + handle its action events ───────────────────

/**
 * Presents the chat notification via Notifee so the inline actions render in
 * every state. Called from the expo background task when a silent chat push
 * arrives. Skipped while the app is foregrounded - the realtime UI handles it.
 */
async function presentNotifeeChat(data: ChatPushData): Promise<void> {
  if (!data.conversationId) return;
  // While the app is foregrounded, only suppress the conversation that's open on
  // screen (you're already reading it). Messages from OTHER conversations still
  // notify. When backgrounded, everything notifies (you're not looking at any).
  if (AppState.currentState === 'active' && isActiveConversation(data.conversationId)) return;
  await ensureNotifeeChannel();
  const unread = Number(data.unreadTotal ?? '0') || 0;
  if (unread > 0) await setAppBadge(unread);
  try {
    await notifee.displayNotification({
      // One notification per conversation: a new message replaces the previous
      // one instead of stacking (standard chat behaviour).
      id: data.conversationId,
      title: data.title ?? 'New message',
      body: data.body ?? '',
      data: {
        screen: 'chat',
        conversationId: data.conversationId,
        audience: data.audience ?? 'user',
      },
      android: {
        channelId: NOTIFEE_CHANNEL,
        importance: AndroidImportance.HIGH,
        visibility: AndroidVisibility.PUBLIC,
        badgeCount: unread > 0 ? unread : undefined,
        pressAction: { id: 'default' }, // tapping the body opens the app
        // WhatsApp-style messaging layout: phones render this expanded with the
        // action buttons visible on the heads-up, without needing to expand.
        style: {
          type: AndroidStyle.MESSAGING,
          person: { name: i18n.t('chat.notifYou') },
          messages: [
            {
              text: data.body ?? '',
              timestamp: Date.now(),
              person: { name: data.title ?? 'New message' },
            },
          ],
        },
        actions: [
          {
            title: i18n.t('chat.notifReply'),
            pressAction: { id: ACTION_REPLY },
            input: {
              allowFreeFormInput: true,
              placeholder: i18n.t('chat.notifReplyPlaceholder'),
            },
          },
          {
            title: i18n.t('chat.notifMarkRead'),
            pressAction: { id: ACTION_MARK_READ },
          },
        ],
      },
    });
  } catch {
    /* best-effort */
  }
}

/** Lets a React layer wire up navigation for a notification body tap (Android). */
let pressNavigate: ((data: ChatPushData) => void) | null = null;
export function setChatNotificationNavigator(fn: ((data: ChatPushData) => void) | null): void {
  pressNavigate = fn;
}

/** Handles Notifee events (Android): action presses + body presses. */
async function handleNotifeeEvent(event: NotifeeEvent): Promise<void> {
  const { type, detail } = event;
  const data = (detail.notification?.data ?? {}) as ChatPushData;

  if (type === EventType.PRESS) {
    if (data.screen === 'chat' && data.conversationId) pressNavigate?.(data);
    return;
  }
  if (type !== EventType.ACTION_PRESS) return;

  const actionId = detail.pressAction?.id;
  if (actionId !== ACTION_REPLY && actionId !== ACTION_MARK_READ) return;

  try {
    await runChatAction(actionId, data, detail.input ?? '');
  } finally {
    const id = detail.notification?.id;
    if (id) await notifee.cancelNotification(id).catch(() => undefined);
  }
}

// ── iOS: handle native category action responses ─────────────────────────────

function extractResponseData(response: Notifications.NotificationResponse): ChatPushData {
  return (response.notification?.request?.content?.data ?? {}) as ChatPushData;
}

async function handleExpoResponse(response: Notifications.NotificationResponse): Promise<void> {
  const action = response.actionIdentifier;
  if (action !== ACTION_REPLY && action !== ACTION_MARK_READ) return;
  const data = extractResponseData(response);
  if (data.screen !== 'chat' || !data.conversationId) return;
  try {
    await runChatAction(action, data, response.userText ?? '');
  } finally {
    const id = response.notification?.request?.identifier;
    if (id) await Notifications.dismissNotificationAsync(id).catch(() => undefined);
  }
}

// ── Receiving the silent push (Android background task) ───────────────────────

/** Pulls our push data out of the background-task payload (Expo exposes it as JSON). */
function extractTaskData(payload: unknown): ChatPushData {
  const p = payload as Record<string, any>;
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

// ── Registration (module scope, runs on early import) ─────────────────────────

// Android: the expo task receives the silent chat push (even when terminated)
// and re-presents it via Notifee with the action buttons.
try {
  TaskManager.defineTask(BACKGROUND_TASK, async ({ data, error }) => {
    if (error || !data) return;
    const payload = extractTaskData(data);
    if (payload.type === 'chat_message') await presentNotifeeChat(payload);
  });
  void Notifications.registerTaskAsync(BACKGROUND_TASK).catch(() => undefined);
} catch {
  /* expo-task-manager native module absent (e.g. OTA to an older build) */
}

// Notifee action handling (Android) - background handler MUST be set at module
// scope so it runs in the headless/terminated case. Guarded so that if this JS
// ever lands (via OTA) on a build without the Notifee native module, it can't
// crash startup - the feature simply won't work until a build that includes it.
try {
  notifee.onBackgroundEvent(handleNotifeeEvent);
  notifee.onForegroundEvent((event) => {
    void handleNotifeeEvent(event);
  });
} catch {
  /* @notifee/react-native native module absent */
}

// iOS native category responses (background + foreground).
Notifications.addNotificationResponseReceivedListener((response) => {
  void handleExpoResponse(response);
});
