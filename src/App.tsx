import { useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { startWorkloadUpdates, stopWorkloadUpdates } from './api/workloadUpdates'
import { AuthProvider, useAuth } from './auth/AuthContext'
import { AdminRoute, ProtectedRoute } from './auth/ProtectedRoute'
import { AppShell } from './components/organisms/AppShell'
import { PendingApprovalNotice } from './components/organisms/PendingApprovalNotice'
import { useCurrentUser } from './hooks/useCurrentUser'
import { LoginPage } from './pages/LoginPage'
import { MonitorPage } from './pages/MonitorPage'
import { UserRegisterPage } from './pages/UserRegisterPage'
import { ContainerRegistryPage } from './pages/ContainerRegistryPage'

/**
 * Gates the app shell behind GET /api/me, once per session, and shows the pending notice for
 * accounts without access. Holds the workload updates connection open while signed in.
 */
function AuthGate() {
  const { initialized, authenticated } = useAuth()
  const { user, status: meStatus, error: meError, deniedTitle } = useCurrentUser(initialized && authenticated)
  const signedIn = initialized && authenticated && meStatus === 'success'

  // Both calls are idempotent and there is no cleanup, so StrictMode's second run opens no extra connection.
  useEffect(() => {
    if (signedIn) {
      startWorkloadUpdates()
    } else {
      stopWorkloadUpdates()
    }
  }, [signedIn])

  if (initialized && authenticated && meStatus === 'pending') {
    return (
      <main className="app-main">
        <PendingApprovalNotice deniedTitle={deniedTitle} />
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
        <Route
          path="/monitor"
          element={
            <ProtectedRoute>
              <MonitorPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/users"
          element={
            <AdminRoute>
              <UserRegisterPage />
            </AdminRoute>
          }
        />
        <Route
          path="/registry"
          element={
            <ProtectedRoute>
              <ContainerRegistryPage />
            </ProtectedRoute>
          }
        />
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
