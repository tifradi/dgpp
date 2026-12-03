import type { ComponentType } from 'react'
import { NavLink } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { getScopedTiers, hasUnrestrictedAccess, type ScopedTier } from '../../lib/navScope'
import { GoldCoinIcon } from '../ui/GoldCoinIcon'

function SellersIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M4 10.5 12 4l8 6.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5.5 9.5V19a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V9.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M9.5 20v-5a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function BanksIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M3 10 12 4l9 6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M4.5 10v9M9 10v9M15 10v9M19.5 10v9" strokeLinecap="round" />
      <path d="M3 19.5h18" strokeLinecap="round" />
    </svg>
  )
}

function RegionsIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path
        d="M12 21s-7-6.1-7-11.5A7 7 0 0 1 19 9.5C19 14.9 12 21 12 21Z"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="9.5" r="2.5" />
    </svg>
  )
}

function RefineriesIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path
        d="M12 3c2 2.2 3 4.3 3 6.2A3 3 0 0 1 9 9.2C9 7.3 10 5.2 12 3Z"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M8 12c-.6 1.6-.9 3-.9 4.2A4.9 4.9 0 0 0 12 21a4.9 4.9 0 0 0 4.9-4.8c0-1.2-.3-2.6-.9-4.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function CustodiansIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="4" y="10" width="16" height="10" rx="1.5" />
      <circle cx="12" cy="15" r="1.5" />
      <path d="M7 10V7a5 5 0 0 1 10 0v3" strokeLinecap="round" />
    </svg>
  )
}

function GoldHoldingsIcon() {
  return <GoldCoinIcon className="h-4.5 w-4.5" />
}

function MineralPricesIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path
        d="M12.6 3.5h6.4a1 1 0 0 1 1 1v6.4a1 1 0 0 1-.3.7l-8.6 8.6a1 1 0 0 1-1.4 0l-6.4-6.4a1 1 0 0 1 0-1.4l8.6-8.6a1 1 0 0 1 .7-.3Z"
        strokeLinejoin="round"
      />
      <circle cx="16.5" cy="7.5" r="1.5" />
    </svg>
  )
}

function DashboardIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="3.5" y="3.5" width="7" height="7" rx="1" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1" />
    </svg>
  )
}

function UsersIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="1.8">
      <circle cx="9" cy="8" r="3" />
      <path d="M3 20c1.1-3 3.3-4.5 6-4.5S13.9 17 15 20" strokeLinecap="round" />
      <circle cx="17" cy="8.5" r="2.5" />
      <path d="M15.5 15.8c2.2.2 3.8 1.6 4.7 4.2" strokeLinecap="round" />
    </svg>
  )
}

function ShieldIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M12 3.5 5 6v6c0 4.5 3 7.5 7 8.5 4-1 7-4 7-8.5V6l-7-2.5Z" strokeLinejoin="round" />
    </svg>
  )
}

function LinkIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M9 15 15 9" strokeLinecap="round" />
      <path d="M11 7.5 12.8 5.7a3.5 3.5 0 1 1 5 5L16 12.5" strokeLinecap="round" />
      <path d="M13 16.5 11.2 18.3a3.5 3.5 0 1 1-5-5L8 11.5" strokeLinecap="round" />
    </svg>
  )
}

function ClipboardIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="5.5" y="4.5" width="13" height="16" rx="1.5" />
      <rect x="9" y="3" width="6" height="3" rx="1" />
      <path d="M8.5 11h7M8.5 14.5h7M8.5 18h4" strokeLinecap="round" />
    </svg>
  )
}

function PermitIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="3" y="13.5" width="14" height="6" rx="1.2" />
      <circle cx="7" cy="16.5" r="1.2" />
      <path d="M9.5 16.5h5" strokeLinecap="round" />
      <path d="M17 15.5h2l2 2.5v1.5h-4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="16.5" cy="19.5" r="1.2" />
      <path d="M6 13.5V8a2 2 0 0 1 2-2h7l3 3v4.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function ReceivingIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M4 4h16v13H4z" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M4 13l4.5 5h7L20 13" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M9.5 13v2.5h5V13" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function AgreementIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="5" y="3.5" width="14" height="17" rx="1.5" />
      <path d="M8.5 8h7M8.5 11.5h7M8.5 15h4" strokeLinecap="round" />
      <path d="m9 19.5 1.8 1.8L15 17" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function InvoiceIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M6 3.5h12v17l-3-2-3 2-3-2-3 2z" strokeLinejoin="round" />
      <path d="M8.5 8h7M8.5 11.5h7M8.5 15h4" strokeLinecap="round" />
    </svg>
  )
}

function CreditorsIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M4 5.5h16v13H4z" strokeLinejoin="round" />
      <path d="M4 10h16M9 10v8.5" strokeLinecap="round" />
    </svg>
  )
}

function ApprovalsIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M12 3.5 4.5 7v5.5c0 4.5 3.2 7.3 7.5 8.5 4.3-1.2 7.5-4 7.5-8.5V7z" strokeLinejoin="round" />
      <path d="m9 12 2 2 4-4.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function SettingsIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M4 7h10M18 7h2M4 17h4M12 17h8" strokeLinecap="round" />
      <circle cx="16" cy="7" r="2" />
      <circle cx="10" cy="17" r="2" />
    </svg>
  )
}

function PaymentInstructionIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="3" y="6" width="18" height="12" rx="1.5" strokeLinejoin="round" />
      <path d="M3 10h18" strokeLinecap="round" />
      <path d="M7 14.5h4" strokeLinecap="round" />
    </svg>
  )
}

function ConsignmentIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="4" y="7.5" width="16" height="12" rx="1.2" strokeLinejoin="round" />
      <path d="M8 7.5V6a4 4 0 0 1 8 0v1.5" strokeLinecap="round" />
    </svg>
  )
}

interface NavItem {
  to: string
  label: string
  icon: ComponentType
  end?: boolean
}

interface NavSection {
  title?: string
  items: NavItem[]
}

const DASHBOARD_SECTION: NavSection = {
  items: [{ to: '/', label: 'Dashboard', icon: DashboardIcon, end: true }],
}

const PROCESS_ITEMS = {
  goldRegistration: { to: '/processes/permits', label: 'Gold Registration', icon: PermitIcon },
  refineryReceiving: { to: '/processes/refinery-batches', label: 'Refinery Receiving', icon: ReceivingIcon },
  purchaseAgreements: { to: '/processes/agreements', label: 'Purchase Agreements', icon: AgreementIcon },
  permitTracker: { to: '/permit-tracker', label: 'Permit Tracker', icon: ClipboardIcon },
  lsmConsignments: { to: '/processes/lsm-consignments', label: 'LSM Consignments', icon: ConsignmentIcon },
}

const FULL_SECTIONS: NavSection[] = [
  DASHBOARD_SECTION,
  {
    title: 'Administration',
    items: [
      { to: '/admin/users', label: 'Users', icon: UsersIcon },
      { to: '/admin/roles', label: 'Roles', icon: ShieldIcon },
      { to: '/admin/role-assignments', label: 'Role Assignment', icon: LinkIcon },
      { to: '/admin/icbs-setup', label: 'iCBS Setup', icon: SettingsIcon },
    ],
  },
  {
    title: 'Registry',
    items: [
      { to: '/sellers', label: 'Gold Sellers', icon: SellersIcon },
      { to: '/refineries', label: 'Refineries', icon: RefineriesIcon },
      { to: '/banks', label: 'Banks', icon: BanksIcon },
      { to: '/regions', label: 'Regions', icon: RegionsIcon },
      { to: '/custodians', label: 'Custodians', icon: CustodiansIcon },
      { to: '/mineral-prices', label: 'Mineral Prices', icon: MineralPricesIcon },
    ],
  },
  {
    title: 'Reserves',
    items: [{ to: '/gold-holdings', label: 'Gold Holdings', icon: GoldHoldingsIcon }],
  },
  {
    title: 'Processes',
    items: [
      PROCESS_ITEMS.goldRegistration,
      PROCESS_ITEMS.refineryReceiving,
      PROCESS_ITEMS.purchaseAgreements,
      PROCESS_ITEMS.permitTracker,
      PROCESS_ITEMS.lsmConsignments,
    ],
  },
  {
    title: 'Payments',
    items: [
      { to: '/approvals', label: 'Approvals Inbox', icon: ApprovalsIcon },
      { to: '/invoices', label: 'Invoices', icon: InvoiceIcon },
      { to: '/payment-instructions', label: 'Payment Instructions', icon: PaymentInstructionIcon },
      { to: '/creditors', label: 'Creditors', icon: CreditorsIcon },
    ],
  },
]

/** Which Processes items each scoped tier needs, in the same order they appear in FULL_SECTIONS. */
const MASTER_PROCESS_ORDER = ['goldRegistration', 'refineryReceiving', 'purchaseAgreements', 'permitTracker', 'lsmConsignments'] as const

const TIER_PROCESS_KEYS: Record<ScopedTier, (typeof MASTER_PROCESS_ORDER)[number][]> = {
  'mining-commission': ['goldRegistration', 'refineryReceiving', 'purchaseAgreements', 'permitTracker'],
  market: ['goldRegistration', 'permitTracker'],
  refinery: ['refineryReceiving', 'permitTracker'],
  lsm: ['lsmConsignments', 'goldRegistration', 'permitTracker'],
}

/** Items outside the Processes group that a tier is also allowed to reach (kept in sync with navScope.ts's prefixes). */
const TIER_EXTRA_ITEMS: Partial<Record<ScopedTier, NavItem[]>> = {
  refinery: [{ to: '/mineral-prices', label: 'Mineral Prices', icon: MineralPricesIcon }],
}

/**
 * A user can hold roles spanning more than one scoped tier at once (e.g.
 * LSM Officer + Refinery Registrar) - every matching tier's items are
 * merged into one Processes section instead of only the first tier
 * matched, so combined roles don't silently lose half their nav.
 */
function buildScopedSections(tiers: ScopedTier[]): NavSection[] {
  const neededKeys = new Set(tiers.flatMap((tier) => TIER_PROCESS_KEYS[tier]))
  const items: NavItem[] = MASTER_PROCESS_ORDER.filter((key) => neededKeys.has(key)).map((key) => PROCESS_ITEMS[key])
  for (const tier of tiers) items.push(...(TIER_EXTRA_ITEMS[tier] ?? []))

  const sections: NavSection[] = []
  if (tiers.includes('mining-commission')) sections.push(DASHBOARD_SECTION)
  sections.push({ title: 'Processes', items })
  return sections
}

export function Sidebar() {
  const { user } = useAuth()
  const roles = user?.roles ?? []
  const sections = hasUnrestrictedAccess(roles) ? FULL_SECTIONS : buildScopedSections(getScopedTiers(roles))

  return (
    <aside className="flex h-screen w-64 shrink-0 flex-col bg-charcoal-900 text-white">
      <div className="flex items-center gap-3 bg-gradient-to-br from-gold-500 to-gold-600 px-5 py-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white/95">
          <GoldCoinIcon className="h-6 w-6 text-gold-600" />
        </div>
        <div className="leading-tight">
          <p className="text-sm font-bold tracking-wide">DGPP</p>
          <p className="text-[11px] text-white/80">Domestic Gold Purchase</p>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4">
        {sections.map((section, i) => (
          <div key={section.title ?? `section-${i}`} className={i > 0 ? 'mt-6' : ''}>
            {section.title && (
              <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-white/40">
                {section.title}
              </p>
            )}
            <div className="flex flex-col gap-0.5">
              {section.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-gold-500 text-charcoal-950'
                        : 'text-white/70 hover:bg-white/10 hover:text-white'
                    }`
                  }
                >
                  <item.icon />
                  {item.label}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>
    </aside>
  )
}
