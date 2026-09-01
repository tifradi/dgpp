import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { PageHeader } from '../../components/ui/PageHeader'
import { SearchInput } from '../../components/ui/SearchInput'
import {
  activateMineralMarket,
  createMineralMarket,
  deactivateMineralMarket,
  getMineralMarkets,
  type MineralMarket,
} from '../../lib/api'
import { matchesSearch } from '../../lib/search'

export function MineralMarketsList() {
  const [markets, setMarkets] = useState<MineralMarket[]>([])
  const [name, setName] = useState('')
  const [search, setSearch] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [togglingId, setTogglingId] = useState<string | null>(null)

  const filteredMarkets = useMemo(() => markets.filter((m) => matchesSearch(search, m.name, m.status)), [markets, search])

  function load() {
    getMineralMarkets()
      .then(setMarkets)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load mineral markets'))
  }

  useEffect(load, [])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      const market = await createMineralMarket(name)
      setMarkets((prev) => [...prev, market].sort((a, b) => a.name.localeCompare(b.name)))
      setName('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create mineral market')
    } finally {
      setSubmitting(false)
    }
  }

  async function toggleStatus(market: MineralMarket) {
    setTogglingId(market.id)
    setError(null)
    try {
      const updated =
        market.status === 'active' ? await deactivateMineralMarket(market.id) : await activateMineralMarket(market.id)
      setMarkets((prev) => prev.map((m) => (m.id === updated.id ? updated : m)))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update mineral market')
    } finally {
      setTogglingId(null)
    }
  }

  return (
    <>
      <PageHeader
        title="Mineral Markets"
        description="Markets where registered gold was purchased, as recorded on a gold registration/permit."
        action={
          <Link to="/processes/permits/new" className="text-sm font-semibold text-navy-700 hover:text-gold-600">
            &larr; Gold Registration
          </Link>
        }
      />

      <form
        onSubmit={handleSubmit}
        className="mb-6 flex flex-col gap-3 rounded-md border border-border bg-surface p-4 sm:flex-row sm:items-end"
      >
        <div className="flex-1">
          <label htmlFor="mineralMarketName" className="text-sm font-medium text-ink">
            Mineral market name
          </label>
          <input
            id="mineralMarketName"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="mt-1 w-full rounded-md border border-border bg-surface-alt px-3 py-2 text-sm outline-none focus:border-navy-700"
          />
        </div>
        <Button type="submit" disabled={submitting}>
          {submitting ? 'Adding…' : 'Add mineral market'}
        </Button>
      </form>

      {error && <p className="mb-4 text-sm font-medium text-red-600">{error}</p>}

      <div className="mb-4">
        <SearchInput value={search} onChange={setSearch} placeholder="Search by market name…" />
      </div>

      <div className="overflow-x-auto rounded-md border border-border bg-surface shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-navy-900 text-white">
            <tr>
              <th className="px-4 py-3 font-medium">Mineral market</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium" />
            </tr>
          </thead>
          <tbody>
            {filteredMarkets.map((m, i) => (
              <tr key={m.id} className={i % 2 === 0 ? 'bg-surface' : 'bg-surface-alt'}>
                <td className="px-4 py-3 font-semibold text-navy-900">{m.name}</td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${
                      m.status === 'active' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
                    }`}
                  >
                    {m.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    disabled={togglingId === m.id}
                    onClick={() => toggleStatus(m)}
                    className="text-sm font-semibold text-navy-700 hover:text-gold-600 disabled:opacity-60"
                  >
                    {togglingId === m.id ? 'Updating…' : m.status === 'active' ? 'Deactivate' : 'Activate'}
                  </button>
                </td>
              </tr>
            ))}
            {filteredMarkets.length === 0 && (
              <tr>
                <td colSpan={3} className="px-4 py-6 text-center text-ink-muted">
                  {markets.length === 0 ? 'No mineral markets yet.' : 'No markets match your search.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  )
}
