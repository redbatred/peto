/**
 * Tracks which conversation the user is currently viewing, so push notifications
 * for THAT conversation are suppressed while it's on screen (you're already
 * reading it). Notifications for other conversations still come through.
 *
 * Plain module state (no React) so the headless/background notification code in
 * messageActions.ts and the foreground handler can read it synchronously.
 */
let activeConversationId: string | null = null;

export function setActiveConversation(id: string | null): void {
  activeConversationId = id;
}

export function getActiveConversation(): string | null {
  return activeConversationId;
}

/** True when `id` is the conversation currently open on screen. */
export function isActiveConversation(id?: string | null): boolean {
  return !!id && id === activeConversationId;
}
