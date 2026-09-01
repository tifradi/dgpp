import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { StageBadge } from '../components/process/StageBadge'
import { PageHeader } from '../components/ui/PageHeader'
import { StatIndicator } from '../components/ui/StatIndicator'
import { useAuth } from '../context/AuthContext'
import {
  getGoldPurchaseAgreements,
  getIndicators,
  getMineralPrices,
  type GoldPurchaseAgreement,
  type Indicator,
  type MineralPrice,
} from '../lib/api'

const DEFAULT_INDICATORS: Indicator[] = [
  { label: 'Inflation Rate', value: '3.2%', change: '-0.1% MoM', trend: 'down' },
  { label: 'Exchange Rate (USD/TZS)', value: '2,595.00', change: '+2.10 today', trend: 'up' },
  { label: 'Foreign Reserves', value: '$5.8B', change: '+1.4% QoQ', trend: 'up' },
]

function formatTzs(amount: number | null): string {
  if (amount === null) return '—'
  return `TZS ${new Intl.NumberFormat('en-TZ', { maximumFractionDigits: 0 }).format(amount)}`
}

export function Dashboard() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [indicators, setIndicators] = useState<Indicator[]>(DEFAULT_INDICATORS)
  const [agreements, setAgreements] = useState<GoldPurchaseAgreement[]>([])
  const [mineralPrices, setMineralPrices] = useState<MineralPrice[]>([])

  useEffect(() => {
    getIndicators().then(setIndicators).catch(() => {})
    getGoldPurchaseAgreements().then(setAgreements).catch(() => {})
    getMineralPrices().then(setMineralPrices).catch(() => {})
  }, [])

  const unpaidAgreements = agreements.filter((a) => a.stage !== 'payment_completed')

  // Prices come back ordered by date desc, so the first occurrence per
  // mineral is its most recent price.
  const latestPriceByMineral = new Map<string, MineralPrice>()
  for (const price of mineralPrices) {
    if (!latestPriceByMineral.has(price.mineralTypeName)) {
      latestPriceByMineral.set(price.mineralTypeName, price)
    }
  }
  const latestPrices = Array.from(latestPriceByMineral.values())

  return (
    <>
      <PageHeader
        title={`Welcome back, ${user?.displayName ?? ''}`}
        description="Overview of gold purchase submissions and market indicators."
      />

      <div className="mb-8">
        <Link
          to="/permit-tracker"
          className="inline-flex items-center justify-center rounded-md border border-dashed border-gold-500 bg-gold-100 px-5 py-4 text-sm font-semibold text-gold-600 hover:bg-gold-100/70"
        >
          Track a permit &rarr;
        </Link>
      </div>

      <section className="mb-10">
        <h2 className="mb-4 text-lg font-semibold text-navy-900">
          Selected Economic Indicators
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {indicators.map((item) => (
            <StatIndicator key={item.label} {...item} />
          ))}
        </div>
      </section>

      <section className="mb-10">
        <h2 className="mb-4 text-lg font-semibold text-navy-900">Current Mineral Prices</h2>
        <div className="overflow-x-auto rounded-md border border-border bg-surface shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="bg-navy-900 text-white">
              <tr>
                <th className="px-4 py-3 font-medium">Mineral</th>
                <th className="px-4 py-3 font-medium">Price (TZS/g)</th>
                <th className="px-4 py-3 font-medium">As of</th>
              </tr>
            </thead>
            <tbody>
              {latestPrices.map((p, i) => (
                <tr key={p.mineralTypeName} className={i % 2 === 0 ? 'bg-surface' : 'bg-surface-alt'}>
                  <td className="px-4 py-3 font-semibold text-navy-900">{p.mineralTypeName}</td>
                  <td className="px-4 py-3 text-ink-muted">
                    {new Intl.NumberFormat('en-TZ', { maximumFractionDigits: 2 }).format(p.pricePerGramTzs)}
                  </td>
                  <td className="px-4 py-3 text-ink-muted">{p.priceDate}</td>
                </tr>
              ))}
              {latestPrices.length === 0 && (
                <tr>
                  <td colSpan={3} className="px-4 py-6 text-center text-ink-muted">
                    No mineral prices set yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-lg font-semibold text-navy-900">
          Gold Purchase Agreements Awaiting Payment
        </h2>
        <div className="overflow-x-auto rounded-md border border-border bg-surface shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="bg-navy-900 text-white">
              <tr>
                <th className="px-4 py-3 font-medium">Agreement No.</th>
                <th className="px-4 py-3 font-medium">Seller</th>
                <th className="px-4 py-3 font-medium">Total value</th>
                <th className="px-4 py-3 font-medium">Stage</th>
              </tr>
            </thead>
            <tbody>
              {unpaidAgreements.map((a, i) => (
                <tr
                  key={a.id}
                  onClick={() => navigate(`/processes/agreements/${a.id}`)}
                  className={`cursor-pointer hover:bg-gold-100 ${i % 2 === 0 ? 'bg-surface' : 'bg-surface-alt'}`}
                >
                  <td className="px-4 py-3 font-semibold text-navy-900">{a.agreementNo}</td>
                  <td className="px-4 py-3 text-ink-muted">{a.sellerName}</td>
                  <td className="px-4 py-3 text-ink-muted">{formatTzs(a.totalValueTzs)}</td>
                  <td className="px-4 py-3">
                    <StageBadge stage={a.stage} />
                  </td>
                </tr>
              ))}
              {unpaidAgreements.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-center text-ink-muted">
                    No agreements awaiting payment.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  )
}
