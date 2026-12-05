// Who's allowed to use the "Hey FG" assistant. It runs on Aaron's personal
// Anthropic key, so by default it's gated to his account — configured by the
// VITE_FG_ASSISTANT_ALLOWED_EMPLOYEE_IDS env var (comma-separated employee IDs),
// read by BOTH the server (process.env, the real cost boundary) and the client
// (import.meta.env, to hide the FAB). Pure + tested so the gate logic is one place.
//
// Fail-closed when unset (2026-12-05, docs/ticket-auth-harden-api-gates.md):
// an empty or missing allowlist denies everyone rather than silently opening a
// personal Anthropic key to every authenticated account. The existing env var
// name stays so Production/Preview config needs no churn.

/** Parse the comma-separated allowlist into normalized (trimmed, lower-cased) IDs. */
export function parseAllowlist(csv: string | undefined): string[] {
  return (csv ?? '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

/** True only when the allowlist is configured and contains this employee ID. */
export function isAllowed(employeeId: string | null | undefined, csv: string | undefined): boolean {
  const allow = parseAllowlist(csv);
  if (allow.length === 0) return false; // unset/empty → fail closed
  const id = (employeeId ?? '').trim().toLowerCase();
  if (!id) return false;
  return allow.includes(id);
}
