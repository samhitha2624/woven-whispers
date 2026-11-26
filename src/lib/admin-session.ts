/** Admin session limits, shared by the dashboard (browser) and the admin API (server). */

/** Signed out after this long without any activity on the admin page. */
export const ADMIN_IDLE_MINUTES = 30;

/** However active, an admin must sign in again this long after signing in. Enforced by the server. */
export const ADMIN_MAX_SESSION_HOURS = 8;

/** Sent with 401 responses when the session is too old, so the dashboard knows to sign out. */
export const SESSION_EXPIRED_CODE = "session_expired";
