import { useEffect, useState } from 'react'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { StatIndicator } from '../components/ui/StatIndicator'
import {
  getExchangeRates,
  getIndicators,
  type ExchangeRate,
  type Indicator,
} from '../lib/api'

const SERVICE_CARDS = [
  {
    title: 'Monetary Policy',
    description:
      'Statements, decisions and the policy framework used to maintain price stability.',
  },
  {
    title: 'Financial Markets',
    description:
      'Interbank rates, treasury bills and bonds, and money market operations.',
  },
  {
    title: 'Banking Supervision',
    description:
      'Regulatory guidelines and oversight for banks and financial institutions.',
  },
  {
    title: 'Statistics',
    description:
      'Economic indicators, exchange rates and macroeconomic data releases.',
  },
]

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

export function Home() {
  const [indicators, setIndicators] = useState<Indicator[]>(DEFAULT_INDICATORS)
  const [exchangeRates, setExchangeRates] = useState<ExchangeRate[]>(
    DEFAULT_EXCHANGE_RATES,
  )

  useEffect(() => {
    getIndicators()
      .then(setIndicators)
      .catch(() => {
        // API not running (e.g. static preview) - keep the fallback data.
      })
    getExchangeRates()
      .then(setExchangeRates)
      .catch(() => {
        // API not running (e.g. static preview) - keep the fallback data.
      })
  }, [])

  return (
    <>
      {/* Hero */}
      <section className="border-b border-border bg-navy-900 text-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 px-4 py-16 text-center">
          <div className="flex h-1.5 w-24 overflow-hidden rounded-full">
            <span className="flex-1 bg-black" />
            <span className="flex-1 bg-gold-500" />
            <span className="flex-1 bg-emerald-600" />
            <span className="flex-1 bg-navy-700" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Bank of Tanzania
          </h1>
          <p className="max-w-2xl text-white/80">
            Maintaining price stability conducive to a balanced and sustainable
            growth of the national economy of Tanzania.
          </p>
          <div className="mt-2 flex gap-3">
            <Button variant="secondary">Explore Publications</Button>
            <Button variant="ghost" className="border-white text-white hover:bg-white hover:text-navy-900">
              Contact Us
            </Button>
          </div>
        </div>
      </section>

      {/* Indicators */}
      <section className="mx-auto max-w-6xl px-4 py-10">
        <h2 className="mb-4 text-lg font-semibold text-navy-900">
          Selected Economic Indicators
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {indicators.map((item) => (
            <StatIndicator key={item.label} {...item} />
          ))}
        </div>
      </section>

      {/* Service cards */}
      <section className="mx-auto max-w-6xl px-4 py-10">
        <h2 className="mb-4 text-lg font-semibold text-navy-900">Core Functions</h2>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {SERVICE_CARDS.map((card) => (
            <Card key={card.title} {...card} />
          ))}
        </div>
      </section>

      {/* Exchange rate table */}
      <section className="mx-auto max-w-6xl px-4 py-10">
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
                <tr
                  key={rate.currency}
                  className={i % 2 === 0 ? 'bg-surface' : 'bg-surface-alt'}
                >
                  <td className="px-4 py-3 font-semibold text-navy-900">
                    {rate.currency}
                  </td>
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
