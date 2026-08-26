import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'

function HomeIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="m4 11 8-7 8 7" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M6 10v9a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function LogoutIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M10 17 15 12 10 7" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M15 12H3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function useBreadcrumbSegments() {
  const { pathname } = useLocation()
  return pathname.split('/').filter(Boolean)
}

export function Topbar() {
  const { user, logout } = useAuth()
  const segments = useBreadcrumbSegments()

  return (
    <header className="flex h-16 shrink-0 items-center justify-between gap-4 bg-gradient-to-r from-charcoal-900 via-charcoal-800 to-gold-600 px-6 text-white">
      <nav className="flex items-center gap-2 text-sm">
        <Link to="/" className="flex items-center gap-1.5 font-medium text-white/90 hover:text-white">
          <HomeIcon />
          Home
        </Link>
        {segments.map((segment, i) => (
          <span key={`${segment}-${i}`} className="flex items-center gap-2">
            <span className="text-white/40">/</span>
            <span className={i === segments.length - 1 ? 'font-semibold text-gold-100' : 'text-white/70'}>
              {segment.replace(/-/g, ' ')}
            </span>
          </span>
        ))}
      </nav>

      {user && (
        <div className="flex items-center gap-3 text-sm">
          <div className="text-right leading-tight">
            <p className="font-medium text-white">{user.displayName}</p>
            <p className="text-xs text-white/70">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={logout}
            aria-label="Sign out"
            title="Sign out"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25"
          >
            <LogoutIcon />
          </button>
        </div>
      )}
    </header>
  )
}
