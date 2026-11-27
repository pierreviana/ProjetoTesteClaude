// Post-login redirect target must be a path on this site (no open redirect).

export const DEFAULT_AFTER_LOGIN = "/";

export function safeNextPath(raw: unknown): string {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > 2048) return DEFAULT_AFTER_LOGIN;
  // Must be an absolute path; "//host" and "/\host" are protocol-relative URLs.
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return DEFAULT_AFTER_LOGIN;
  // Control characters (e.g. tab/newline) can be stripped by browsers into "//".
  if (/[\u0000-\u001f\u007f]/.test(raw)) return DEFAULT_AFTER_LOGIN;
  if (raw.startsWith("/login")) return DEFAULT_AFTER_LOGIN;
  return raw;
}
