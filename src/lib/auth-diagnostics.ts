/**
 * A small, privacy-conscious on-device log of auth lifecycle events.
 *
 * Why: HomeBase's sign-in sometimes drops on mobile (see session history in
 * Supabase — every logout coincided with a scheduled token refresh, which
 * succeeded server-side but apparently never landed back on the device,
 * likely because iOS suspended the app mid-refresh). Supabase's own auth
 * logs don't show *why* a given refresh failed on a particular device, so
 * this keeps a short local trail — event type, whether a session was
 * present, tab visibility and network state — purely as metadata. It never
 * stores tokens, emails, or any other session content, so it's safe to
 * export and share for troubleshooting.
 */

const STORAGE_KEY = "homebase:auth-diagnostics";
const MAX_ENTRIES = 40;

export interface AuthDiagnosticEntry {
  /** ISO timestamp */
  ts: string;
  /** e.g. "SIGNED_IN", "SIGNED_OUT", "TOKEN_REFRESHED", "visibilitychange:visible", "online", "offline" */
  event: string;
  hasSession: boolean;
  visibility: DocumentVisibilityState | "unknown";
  online: boolean;
}

function readAll(): AuthDiagnosticEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as AuthDiagnosticEntry[]) : [];
  } catch {
    return [];
  }
}

function writeAll(entries: AuthDiagnosticEntry[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries.slice(-MAX_ENTRIES)));
  } catch {
    /* storage full or unavailable: skip silently, this is best-effort diagnostics */
  }
}

export function recordAuthEvent(event: string, hasSession: boolean) {
  const entry: AuthDiagnosticEntry = {
    ts: new Date().toISOString(),
    event,
    hasSession,
    visibility: typeof document !== "undefined" ? document.visibilityState : "unknown",
    online: typeof navigator !== "undefined" ? navigator.onLine : true,
  };
  writeAll([...readAll(), entry]);
}

export function getAuthDiagnostics(): AuthDiagnosticEntry[] {
  return readAll();
}

export function authDiagnosticsText(): string {
  const entries = readAll();
  if (!entries.length) return "No sign-in diagnostics recorded yet on this device.";
  return entries.map((e) => `${e.ts}  ${e.event.padEnd(22)} session=${e.hasSession ? "yes" : "no "} visibility=${e.visibility} online=${e.online}`).join("\n");
}

/** Wires visibility/connectivity listeners that feed the same log, so a logout can be correlated against app-foreground/background timing. Call once at app startup. */
export function installAuthDiagnosticsListeners() {
  if (typeof document === "undefined") return () => {};
  const onVisibility = () => recordAuthEvent(`visibilitychange:${document.visibilityState}`, true);
  const onOnline = () => recordAuthEvent("online", true);
  const onOffline = () => recordAuthEvent("offline", true);
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("online", onOnline);
  window.addEventListener("offline", onOffline);
  return () => {
    document.removeEventListener("visibilitychange", onVisibility);
    window.removeEventListener("online", onOnline);
    window.removeEventListener("offline", onOffline);
  };
}
