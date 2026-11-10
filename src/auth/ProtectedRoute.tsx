import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from './AuthContext'

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { initialized, authenticated } = useAuth()

  if (!initialized) {
    return <p role="status">Signing in...</p>
  }
  if (!authenticated) {
    return <Navigate to="/login" replace />
  }
  return <>{children}</>
}

/**
 * Hides admin routes from non-admins (US 1.1, 1.3). The backend enforces the actual authorization.
 */
export function AdminRoute({ children }: { children: ReactNode }) {
  const { initialized, authenticated, isAdmin } = useAuth()

  if (!initialized) {
    return <p role="status">Signing in...</p>
  }
  if (!authenticated) {
    return <Navigate to="/login" replace />
  }
  if (!isAdmin) {
    return <p role="alert">This page requires administrator privileges.</p>
  }
  return <>{children}</>
}
