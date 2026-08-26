import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { getAllowedPrefixes, getHomePath, getNavTier } from '../../lib/navScope'
import { Sidebar } from './Sidebar'
import { Topbar } from './Topbar'
import { DashboardFooter } from './DashboardFooter'

export function DashboardLayout() {
  const { user } = useAuth()
  const location = useLocation()
  const tier = getNavTier(user?.roles ?? [])
  const allowedPrefixes = getAllowedPrefixes(tier)

  const isAllowed =
    !allowedPrefixes ||
    allowedPrefixes.some((prefix) => (prefix === '/' ? location.pathname === '/' : location.pathname.startsWith(prefix)))
  if (!isAllowed) {
    return <Navigate to={getHomePath(tier)} replace />
  }

  return (
    <div className="flex h-screen bg-cream">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />
        <main className="flex-1 overflow-y-auto p-6">
          <Outlet />
        </main>
        <DashboardFooter />
      </div>
    </div>
  )
}
