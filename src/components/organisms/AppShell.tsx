import type { ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { Logo } from '../atoms/Logo'

function MonitorIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2" y="3" width="20" height="14" rx="2" />
      <path d="M8 21h8M12 17v4" />
      <path d="M7 8l3 3 2-2 3 3" />
    </svg>
  )
}

function RegistryIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
      <path d="M3.29 7L12 12l8.71-5M12 22V12" />
    </svg>
  )
}

function AdminIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  )
}

interface AppShellProps {
  userEmail: string | null
  children: ReactNode
}

/**
 * Top header (brand + user + logout) plus a left icon-only nav rail, replacing the previous
 * single horizontal NavBar. Only rendered once authenticated (App.tsx keeps that gating).
 */
export function AppShell({ userEmail, children }: AppShellProps) {
  const { authenticated, isAdmin, logout } = useAuth()

  if (!authenticated) {
    return <main className="app-main">{children}</main>
  }

  const navItems = [
    { to: '/monitor', icon: <MonitorIcon />, label: 'Monitor' },
    { to: '/registry', icon: <RegistryIcon />, label: 'Registry' },
    ...(isAdmin ? [{ to: '/users', icon: <AdminIcon />, label: 'Users' }] : []),
  ]

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header-brand">
          <span className="app-header-eyebrow">Workload Scheduling</span>
          <span className="app-header-title">
            <Logo size={14} /> Cost Advisor
          </span>
        </div>
        <div className="app-header-user">
          {userEmail ? <span className="app-header-email">{userEmail}</span> : null}
          <span className="app-header-divider">|</span>
          <button type="button" className="app-header-logout" onClick={logout}>
            Logout
          </button>
        </div>
      </header>

      <div className="app-body">
        <nav className="side-nav">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              aria-label={item.label}
              className={({ isActive }) => ['side-nav-item', isActive ? 'side-nav-item-active' : ''].join(' ').trim()}
            >
              {item.icon}
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
        <main className="app-main">{children}</main>
      </div>
    </div>
  )
}
