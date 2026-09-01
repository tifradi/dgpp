import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { PageHeader } from '../../components/ui/PageHeader'
import { SearchInput } from '../../components/ui/SearchInput'
import { useAuth } from '../../context/AuthContext'
import { getMineralPrices, getMineralTypes, upsertMineralPrice, type MineralPrice, type MineralType } from '../../lib/api'
import { matchesSearch } from '../../lib/search'

const inputClass =
  'mt-1 w-full rounded-md border border-border bg-surface-alt px-3 py-2 text-sm outline-none focus:border-navy-700'
const labelClass = 'text-sm font-medium text-ink'

const PRICE_SETTER_ROLES = ['Administrator', 'Mining Commission Officer']

function formatTzs(amount: number): string {
  return new Intl.NumberFormat('en-TZ', { maximumFractionDigits: 2 }).format(amount)
}

export function MineralPricesList() {
  const { user } = useAuth()
  const canSetPrices = (user?.roles ?? []).some((r) => PRICE_SETTER_ROLES.includes(r))
  const [prices, setPrices] = useState<MineralPrice[]>([])
  const [mineralTypes, setMineralTypes] = useState<MineralType[]>([])
  const [mineralTypeId, setMineralTypeId] = useState('')
  const [priceDate, setPriceDate] = useState(new Date().toISOString().slice(0, 10))
  const [pricePerGramTzs, setPricePerGramTzs] = useState('')
  const [search, setSearch] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const filteredPrices = useMemo(
    () => prices.filter((p) => matchesSearch(search, p.mineralTypeName, p.priceDate)),
    [prices, search],
  )

  function load() {
    getMineralPrices()
      .then(setPrices)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load mineral prices'))
  }

  useEffect(load, [])
  useEffect(() => {
    getMineralTypes()
      .then((all) => setMineralTypes(all.filter((t) => t.status === 'active')))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load mineral types'))
  }, [])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      const price = await upsertMineralPrice({ mineralTypeId, priceDate, pricePerGramTzs })
      setPrices((prev) => [price, ...prev.filter((p) => !(p.mineralTypeId === price.mineralTypeId && p.priceDate === price.priceDate))])
      setPricePerGramTzs('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to set mineral price')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Mineral Prices"
        description="Daily reference price per gram (TZS), by mineral - looked up automatically on the refinery results form."
        action={
          <Link to="/processes/refinery-batches" className="text-sm font-semibold text-navy-700 hover:text-gold-600">
            &larr; Refinery Receiving
          </Link>
        }
      />

      {!canSetPrices && (
        <div className="mb-6 rounded-md border border-dashed border-gold-500 bg-gold-100 px-4 py-3 text-sm text-navy-900">
          You don't hold the <strong>Administrator</strong> or <strong>Mining Commission Officer</strong> role, so
          you can view prices here but can't set them.
        </div>
      )}

      {canSetPrices && (
      <form
        onSubmit={handleSubmit}
        className="mb-6 flex flex-col gap-3 rounded-md border border-border bg-surface p-4 sm:flex-row sm:items-end"
      >
        <div className="flex-1">
          <label htmlFor="mineralTypeId" className={labelClass}>
            Mineral
          </label>
          <select
            id="mineralTypeId"
            value={mineralTypeId}
            onChange={(e) => setMineralTypeId(e.target.value)}
            required
            className={inputClass}
          >
            <option value="">Select a mineral…</option>
            {mineralTypes.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="priceDate" className={labelClass}>
            Date
          </label>
          <input
            id="priceDate"
            type="date"
            value={priceDate}
            onChange={(e) => setPriceDate(e.target.value)}
            required
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="pricePerGramTzs" className={labelClass}>
            Price (TZS/g)
          </label>
          <input
            id="pricePerGramTzs"
            type="number"
            step="0.01"
            min="0"
            value={pricePerGramTzs}
            onChange={(e) => setPricePerGramTzs(e.target.value)}
            required
            className={inputClass}
          />
        </div>
        <Button type="submit" disabled={submitting}>
          {submitting ? 'Saving…' : 'Set price'}
        </Button>
      </form>
      )}

      {error && <p className="mb-4 text-sm font-medium text-red-600">{error}</p>}

      <div className="mb-4">
        <SearchInput value={search} onChange={setSearch} placeholder="Search by mineral or date…" />
      </div>

      <div className="overflow-x-auto rounded-md border border-border bg-surface shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-navy-900 text-white">
            <tr>
              <th className="px-4 py-3 font-medium">Date</th>
              <th className="px-4 py-3 font-medium">Mineral</th>
              <th className="px-4 py-3 font-medium">Price (TZS/g)</th>
            </tr>
          </thead>
          <tbody>
            {filteredPrices.map((p, i) => (
              <tr key={p.id} className={i % 2 === 0 ? 'bg-surface' : 'bg-surface-alt'}>
                <td className="px-4 py-3 text-ink-muted">{p.priceDate}</td>
                <td className="px-4 py-3 font-semibold text-navy-900">{p.mineralTypeName}</td>
                <td className="px-4 py-3 text-ink-muted">{formatTzs(p.pricePerGramTzs)}</td>
              </tr>
            ))}
            {filteredPrices.length === 0 && (
              <tr>
                <td colSpan={3} className="px-4 py-6 text-center text-ink-muted">
                  {prices.length === 0 ? 'No prices set yet.' : 'No prices match your search.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  )
}
