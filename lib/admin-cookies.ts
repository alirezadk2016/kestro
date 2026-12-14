/* Helpers for the panel's sign-in routes (14 December 2026). */

/** A short description of the device, for the account's own list of sessions. */
export function device(request: Request): string {
  const agent = request.headers.get("user-agent") ?? "";
  const os = /iPhone|iPad/.test(agent)
    ? "iPhone eller iPad"
    : /Android/.test(agent)
      ? "Android"
      : /Mac OS X/.test(agent)
        ? "Mac"
        : /Windows/.test(agent)
          ? "Windows"
          : "Ukendt enhed";
  const browser = /Edg\//.test(agent)
    ? "Edge"
    : /Firefox\//.test(agent)
      ? "Firefox"
      : /Chrome\//.test(agent)
        ? "Chrome"
        : /Safari\//.test(agent)
          ? "Safari"
          : "";
  return browser ? `${browser} på ${os}` : os;
}

/*
 * Whether to mark a cookie Secure: what the proxy terminated, or
 * production, which is HTTPS-only. Local http development gets an
 * unmarked cookie, the only case that needs one.
 */
export function cookieOptions(request: Request, maxAge: number, path: string) {
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0].trim();
  const secure =
    forwardedProto === "https" ||
    new URL(request.url).protocol === "https:" ||
    process.env.NODE_ENV === "production";
  return { httpOnly: true, sameSite: "lax" as const, secure, path, maxAge };
}

/** A short note for the accounts page after a change: "ok:…" or "fejl:…". */
export const ACCOUNT_NOTE_COOKIE = "kestro_admin_konto";
/** An invitation link shown once, when no mail could carry it: two minutes. */
export const INVITE_LINK_COOKIE = "kestro_admin_invitation";
