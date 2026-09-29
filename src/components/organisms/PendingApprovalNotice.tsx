/**
 * Shown by App.tsx instead of the NavBar and page when the account isn't whitelisted yet.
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
