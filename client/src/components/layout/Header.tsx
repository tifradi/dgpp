import { useState } from 'react'
import { useAuth } from '../../context/AuthContext'

const NAV_LINKS = [
  { label: 'Monetary Policy', href: '#' },
  { label: 'Financial Markets', href: '#' },
  { label: 'Supervision', href: '#' },
  { label: 'Statistics', href: '#' },
  { label: 'Publications', href: '#' },
  { label: 'About Us', href: '#' },
]

export function Header() {
  const [menuOpen, setMenuOpen] = useState(false)
  const { user, logout } = useAuth()

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-surface">
      {/* Utility bar */}
      <div className="bg-navy-950 text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-1.5 text-xs">
          <div className="flex items-center gap-4">
            <a href="#" className="hover:text-gold-400">
              English
            </a>
            <a href="#" className="hover:text-gold-400">
              Kiswahili
            </a>
          </div>
          <div className="flex items-center gap-4">
            <a href="#" className="hover:text-gold-400">
              Contact
            </a>
            <a href="#" className="hover:text-gold-400">
              FAQ
            </a>
            <div className="flex items-center gap-3 border-l border-white/20 pl-4">
              <a href="#" aria-label="Facebook" className="hover:text-gold-400">
                FB
              </a>
              <a href="#" aria-label="Twitter" className="hover:text-gold-400">
                X
              </a>
              <a href="#" aria-label="YouTube" className="hover:text-gold-400">
                YT
              </a>
            </div>
            {user && (
              <div className="flex items-center gap-3 border-l border-white/20 pl-4">
                <span className="text-white/80">{user.displayName}</span>
                <button
                  type="button"
                  onClick={logout}
                  className="font-semibold hover:text-gold-400"
                >
                  Sign out
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main header: dual logo + nav */}
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <a href="#" className="flex items-center gap-3">
          <div
            className="flex h-11 w-11 items-center justify-center rounded-full bg-navy-800 text-xs font-bold text-white"
            aria-hidden="true"
          >
            GT
          </div>
          <div
            className="flex h-11 w-11 items-center justify-center rounded-full bg-gold-500 text-xs font-bold text-navy-950"
            aria-hidden="true"
          >
            BOT
          </div>
          <div className="leading-tight">
            <p className="text-sm font-bold text-navy-900">Bank of Tanzania</p>
            <p className="text-xs text-ink-muted">Central Bank Template</p>
          </div>
        </a>

        <nav className="hidden items-center gap-6 md:flex">
          {NAV_LINKS.map((link) => (
            <a
              key={link.label}
              href={link.href}
              className="text-sm font-medium text-navy-900 hover:text-gold-600"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <button
          type="button"
          className="flex flex-col gap-1.5 md:hidden"
          aria-label="Toggle menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span className="h-0.5 w-6 bg-navy-900" />
          <span className="h-0.5 w-6 bg-navy-900" />
          <span className="h-0.5 w-6 bg-navy-900" />
        </button>
      </div>

      {menuOpen && (
        <nav className="flex flex-col gap-1 border-t border-border bg-surface px-4 py-3 md:hidden">
          {NAV_LINKS.map((link) => (
            <a
              key={link.label}
              href={link.href}
              className="rounded-sm px-2 py-2 text-sm font-medium text-navy-900 hover:bg-surface-alt"
            >
              {link.label}
            </a>
          ))}
        </nav>
      )}
    </header>
  )
}
