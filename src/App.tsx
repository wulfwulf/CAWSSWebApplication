import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './auth/AuthContext'
import { AppShell } from './components/organisms/AppShell'
import { PendingApprovalNotice } from './components/organisms/PendingApprovalNotice'
import { useCurrentUser } from './hooks/useCurrentUser'
import { LoginPage } from './pages/LoginPage'
import './App.css'

/**
 * Gates the whole app shell (AppShell chrome + routed pages) behind GET /api/me, once per
 * authenticated session — not per page, since a not-yet-whitelisted account (contracts.md,
 * revised 15/09/2026) should see the same "pending approval" state regardless of which of the
 * four pages it requested.
 */
function AuthGate() {
  const { initialized, authenticated } = useAuth()
  const { user, status: meStatus, error: meError } = useCurrentUser(initialized && authenticated)

  if (initialized && authenticated && meStatus === 'pending') {
    return (
      <main className="app-main">
        <PendingApprovalNotice />
      </main>
    )
  }

  if (initialized && authenticated && meStatus === 'error') {
    return (
      <main className="app-main">
        <p role="alert">{meError ?? 'Could not load your profile.'}</p>
      </main>
    )
  }

  if (initialized && authenticated && (meStatus === 'idle' || meStatus === 'loading')) {
    return (
      <main className="app-main">
        <p role="status">Loading your profile...</p>
      </main>
    )
  }

  return (
    <AppShell userEmail={authenticated ? (user?.email ?? null) : null}>
      <Routes>
        <Route path="/" element={<LoginPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppShell>
  )
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AuthGate />
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
