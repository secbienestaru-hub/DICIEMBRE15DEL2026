const safeOAuthErrorCodes = new Set([
  "access_denied",
  "invalid_client",
  "invalid_grant",
  "invalid_request",
  "server_error",
  "temporarily_unavailable",
  "unauthorized_client",
  "unsupported_grant_type"
]);

export function getSafeOAuthErrorCode(error: unknown): string {
  if (typeof error !== "object" || error === null || !("code" in error)) return "UNKNOWN";
  const code = error.code;
  return typeof code === "string" && safeOAuthErrorCodes.has(code) ? code : "UNKNOWN";
}
