import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { PageHeader } from '../../components/ui/PageHeader'
import { SearchInput } from '../../components/ui/SearchInput'
import { createGoldHolding, getCustodians, getGoldHoldings, type Custodian, type GoldHolding } from '../../lib/api'
import { matchesSearch } from '../../lib/search'

const inputClass =
  'mt-1 w-full rounded-md border border-border bg-surface-alt px-3 py-2 text-sm outline-none focus:border-navy-700'
const labelClass = 'text-sm font-medium text-ink'

function todayIso() {
  return new Date().toISOString().slice(0, 10)
}

export function GoldHoldingsList() {
  const [holdings, setHoldings] = useState<GoldHolding[]>([])
  const [custodians, setCustodians] = useState<Custodian[]>([])
  const [custodianId, setCustodianId] = useState('')
  const [quantityGrams, setQuantityGrams] = useState('')
  const [valueTzs, setValueTzs] = useState('')
  const [recordedAt, setRecordedAt] = useState(todayIso())
  const [notes, setNotes] = useState('')
  const [search, setSearch] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const filteredHoldings = useMemo(
    () => holdings.filter((h) => matchesSearch(search, h.custodianName, h.notes, h.recordedAt)),
    [holdings, search],
  )

  function load() {
    getGoldHoldings()
      .then(setHoldings)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load gold holdings'))
  }

  useEffect(load, [])
  useEffect(() => {
    getCustodians()
      .then(setCustodians)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load custodians'))
  }, [])

  const totalGrams = holdings.reduce((sum, h) => sum + h.quantityGrams, 0)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      const holding = await createGoldHolding({ custodianId, quantityGrams, valueTzs, recordedAt, notes })
      setHoldings((prev) => [holding, ...prev])
      setQuantityGrams('')
      setValueTzs('')
      setNotes('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record gold holding')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Gold Holdings"
        description="The Bank of Tanzania's gold reserve positions, by custodian."
        action={
          <Link to="/custodians" className="text-sm font-semibold text-navy-700 hover:text-gold-600">
            Manage custodians &rarr;
          </Link>
        }
      />

      <div className="mb-6 rounded-md border border-gold-500 bg-gold-100 px-4 py-3">
        <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">Total recorded</p>
        <p className="text-2xl font-semibold text-navy-900">{totalGrams.toLocaleString()} g</p>
      </div>

      <form onSubmit={handleSubmit} className="mb-6 rounded-md border border-border bg-surface p-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="custodianId" className={labelClass}>
              Custodian
            </label>
            <select
              id="custodianId"
              value={custodianId}
              onChange={(e) => setCustodianId(e.target.value)}
              required
              className={inputClass}
            >
              <option value="">Select a custodian…</option>
              {custodians.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.displayName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="quantityGrams" className={labelClass}>
              Quantity (grams)
            </label>
            <input
              id="quantityGrams"
              type="number"
              step="0.0001"
              min="0"
              value={quantityGrams}
              onChange={(e) => setQuantityGrams(e.target.value)}
              required
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="valueTzs" className={labelClass}>
              Value (TZS)
            </label>
            <input
              id="valueTzs"
              type="number"
              step="0.01"
              min="0"
              value={valueTzs}
              onChange={(e) => setValueTzs(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="recordedAt" className={labelClass}>
              Recorded date
            </label>
            <input
              id="recordedAt"
              type="date"
              value={recordedAt}
              onChange={(e) => setRecordedAt(e.target.value)}
              required
              className={inputClass}
            />
          </div>
        </div>
        <div className="mt-4">
          <label htmlFor="notes" className={labelClass}>
            Notes
          </label>
          <input id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} className={inputClass} />
        </div>
        <Button type="submit" disabled={submitting} className="mt-4">
          {submitting ? 'Recording…' : 'Record holding'}
        </Button>
      </form>

      {error && <p className="mb-4 text-sm font-medium text-red-600">{error}</p>}

      <div className="mb-4">
        <SearchInput value={search} onChange={setSearch} placeholder="Search by custodian, date, or notes…" />
      </div>

      <div className="overflow-x-auto rounded-md border border-border bg-surface shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-navy-900 text-white">
            <tr>
              <th className="px-4 py-3 font-medium">Custodian</th>
              <th className="px-4 py-3 font-medium">Quantity</th>
              <th className="px-4 py-3 font-medium">Value (TZS)</th>
              <th className="px-4 py-3 font-medium">Recorded</th>
              <th className="px-4 py-3 font-medium">Notes</th>
            </tr>
          </thead>
          <tbody>
            {filteredHoldings.map((h, i) => (
              <tr key={h.id} className={i % 2 === 0 ? 'bg-surface' : 'bg-surface-alt'}>
                <td className="px-4 py-3 font-semibold text-navy-900">{h.custodianName}</td>
                <td className="px-4 py-3 text-ink-muted">{h.quantityGrams.toLocaleString()} g</td>
                <td className="px-4 py-3 text-ink-muted">
                  {h.valueTzs === null ? '—' : h.valueTzs.toLocaleString()}
                </td>
                <td className="px-4 py-3 text-ink-muted">{h.recordedAt}</td>
                <td className="px-4 py-3 text-ink-muted">{h.notes ?? '—'}</td>
              </tr>
            ))}
            {filteredHoldings.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-ink-muted">
                  {holdings.length === 0 ? 'No gold holdings recorded yet.' : 'No holdings match your search.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  )
}
