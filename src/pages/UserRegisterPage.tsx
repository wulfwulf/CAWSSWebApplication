import { WhitelistPanel } from '../components/organisms/WhitelistPanel'

/** US 1.1, 1.3. Admin-only - reachability is gated by auth/ProtectedRoute's AdminRoute. */
export function UserRegisterPage() {
  return (
    <section>
      <WhitelistPanel />
    </section>
  )
}
