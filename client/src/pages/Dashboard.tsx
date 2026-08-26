import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { PageHeader } from '../components/ui/PageHeader'
import { StatIndicator } from '../components/ui/StatIndicator'
import { useAuth } from '../context/AuthContext'
import {
  getExchangeRates,
  getIndicators,
  getRegistrations,
  type ExchangeRate,
  type Indicator,
  type Registration,
} from '../lib/api'

const DEFAULT_INDICATORS: Indicator[] = [
  { label: 'Inflation Rate', value: '3.2%', change: '-0.1% MoM', trend: 'down' },
  { label: 'Exchange Rate (USD/TZS)', value: '2,595.00', change: '+2.10 today', trend: 'up' },
  { label: 'Repo Rate', value: '6.00%', change: 'unchanged', trend: 'flat' },
  { label: 'Foreign Reserves', value: '$5.8B', change: '+1.4% QoQ', trend: 'up' },
]

const DEFAULT_EXCHANGE_RATES: ExchangeRate[] = [
  { currency: 'USD', buying: '2,590.12', selling: '2,600.45' },
  { currency: 'EUR', buying: '2,810.34', selling: '2,822.90' },
  { currency: 'GBP', buying: '3,285.60', selling: '3,299.15' },
  { currency: 'KES', buying: '20.05', selling: '20.32' },
]

export function Dashboard() {
  const { user } = useAuth()
  const [indicators, setIndicators] = useState<Indicator[]>(DEFAULT_INDICATORS)
  const [exchangeRates, setExchangeRates] = useState<ExchangeRate[]>(DEFAULT_EXCHANGE_RATES)
  const [registrations, setRegistrations] = useState<Registration[]>([])

  useEffect(() => {
    getIndicators().then(setIndicators).catch(() => {})
    getExchangeRates().then(setExchangeRates).catch(() => {})
    getRegistrations().then(setRegistrations).catch(() => {})
  }, [])

  const pending = registrations.filter((r) => r.stage !== 'payment_completed').length

  return (
    <>
      <PageHeader
        title={`Welcome back, ${user?.displayName ?? ''}`}
        description="Overview of gold purchase submissions and market indicators."
      />

      <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Link
          to="/processes/client-registration"
          className="rounded-md border border-border bg-surface p-5 shadow-sm hover:shadow-md"
        >
          <p className="text-2xl font-bold text-navy-900">{registrations.length}</p>
          <p className="text-sm text-ink-muted">Total submissions</p>
        </Link>
        <Link
          to="/processes/client-registration"
          className="rounded-md border border-border bg-surface p-5 shadow-sm hover:shadow-md"
        >
          <p className="text-2xl font-bold text-gold-600">{pending}</p>
          <p className="text-sm text-ink-muted">In progress</p>
        </Link>
        <Link
          to="/processes/client-registration/new"
          className="flex items-center justify-center rounded-md border border-dashed border-gold-500 bg-gold-100 p-5 text-sm font-semibold text-gold-600 hover:bg-gold-100/70"
        >
          + New client registration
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

      <section>
        <h2 className="mb-4 text-lg font-semibold text-navy-900">
          Indicative Exchange Rates
        </h2>
        <div className="overflow-x-auto rounded-md border border-border bg-surface shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="bg-navy-900 text-white">
              <tr>
                <th className="px-4 py-3 font-medium">Currency</th>
                <th className="px-4 py-3 font-medium">Buying</th>
                <th className="px-4 py-3 font-medium">Selling</th>
              </tr>
            </thead>
            <tbody>
              {exchangeRates.map((rate, i) => (
                <tr key={rate.currency} className={i % 2 === 0 ? 'bg-surface' : 'bg-surface-alt'}>
                  <td className="px-4 py-3 font-semibold text-navy-900">{rate.currency}</td>
                  <td className="px-4 py-3 text-ink-muted">{rate.buying}</td>
                  <td className="px-4 py-3 text-ink-muted">{rate.selling}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  )
}
