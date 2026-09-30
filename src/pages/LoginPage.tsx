import { Navigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { Button } from '../components/atoms/Button'
import { Logo } from '../components/atoms/Logo'

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.9c1.7-1.57 2.7-3.87 2.7-6.62z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.9-2.26c-.8.54-1.84.86-3.06.86-2.35 0-4.34-1.59-5.05-3.72H.96v2.33A9 9 0 0 0 9 18z"
      />
      <path
        fill="#FBBC05"
        d="M3.95 10.7A5.4 5.4 0 0 1 3.67 9c0-.59.1-1.17.28-1.7V4.97H.96A9 9 0 0 0 0 9c0 1.45.35 2.83.96 4.03l2.99-2.33z"
      />
      <path
        fill="#EA4335"
        d="M9 3.58c1.32 0 2.51.46 3.44 1.35l2.58-2.58C13.46.89 11.43 0 9 0A9 9 0 0 0 .96 4.97l2.99 2.33C4.66 5.17 6.65 3.58 9 3.58z"
      />
    </svg>
  )
}

function KeycloakIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="8" cy="15" r="4" />
      <path d="M10.85 12.15 19 4" />
      <path d="m18 5 2 2" />
      <path d="m15 8 2 2" />
    </svg>
  )
}

/** US 1.2 — each button goes straight to its own identity provider: Google skips Keycloak's login
 * page (idpHint), Keycloak shows its username/password page (which lists no other providers). */
export function LoginPage() {
  const { initialized, authenticated, login } = useAuth()

  if (initialized && authenticated) {
    return <Navigate to="/monitor" replace />
  }

  return (
    <div className="login-screen">
      <div className="login-card">
        <div className="login-brand-panel">
          <div>
            <span className="login-brand-eyebrow">Workload Scheduling</span>
            <div className="login-brand-title">Cost Advisor</div>
            <p className="login-brand-blurb">
              Schedule containerized workloads at minimum energy cost using real-time electricity
              price forecasts.
            </p>
          </div>
          <div className="login-brand-footer">
            <div className="login-brand-footer-label">Powered by</div>
            <div className="login-brand-footer-list">
              <span>Carnot Electricity Price Forecasts</span>
              <span>Docker Container API</span>
            </div>
          </div>
        </div>

        <div className="login-form-panel">
          <span className="login-mark">
            <Logo size={28} />
          </span>
          <h1>Cost-Aware Workload Scheduling</h1>
          <p>Sign in to create and monitor your workloads.</p>
          <div className="login-providers">
            <Button className="btn-idp" onClick={() => login('google')} disabled={!initialized}>
              <GoogleIcon />
              Sign in with Google
            </Button>
            <Button className="btn-idp" onClick={() => login('keycloak')} disabled={!initialized}>
              <KeycloakIcon />
              Sign in with Keycloak
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
