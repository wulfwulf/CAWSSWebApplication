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
 * UI-only gate for US 5.1 (hides the admin route/nav entry for non-admins). The real
 * authorization boundary is the backend's [Authorize(Roles = "administrator")] — this never
 * substitutes for it.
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
