/**
 * Shown by the app shell (App.tsx), in place of the normal NavBar + routed page, when
 * GET /api/me denies access because the authenticated Google account isn't whitelisted yet
 * (contracts.md, revised 15/09/2026). Not a page/route of its own - the four-page structure in
 * CLAUDE.md §4 stays intact.
 */
export function PendingApprovalNotice() {
  return (
    <section className="pending-approval">
      <h1>Awaiting approval</h1>
      <p>
        Your account is awaiting approval from an administrator before you can use the system. Try
        again later, or contact an administrator to get your email whitelisted.
      </p>
    </section>
  )
}
