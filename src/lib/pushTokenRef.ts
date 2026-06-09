/** Module-level singleton so both the notification hook and sign-out flow
 *  can access the current device push token without prop-drilling. */
let _token: string | null = null;

export const setPushTokenRef = (token: string | null): void => { _token = token; };
export const getPushTokenRef = (): string | null => _token;
