import { useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { PageHeader } from '../../../components/ui/PageHeader'
import { Button } from '../../../components/ui/Button'
import { createRefineryResult, getRefineryBatch, type RefineryBatchDetail as BatchDetail } from '../../../lib/api'

const inputClass =
  'mt-1 w-full rounded-md border border-border bg-surface-alt px-3 py-2 text-sm outline-none focus:border-navy-700'
const labelClass = 'text-sm font-medium text-ink'

const STATUS_STYLES: Record<BatchDetail['status'], string> = {
  received: 'bg-slate-200 text-slate-800',
  agreed: 'bg-emerald-100 text-emerald-700',
  disputed: 'bg-red-100 text-red-700',
}

export function RefineryBatchDetail() {
  const { id } = useParams<{ id: string }>()
  const [batch, setBatch] = useState<BatchDetail | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const [meltedWeightGrams, setMeltedWeightGrams] = useState('')
  const [purityPercent, setPurityPercent] = useState('')
  const [fineWeightGrams, setFineWeightGrams] = useState('')
  const [pricePerGramTzs, setPricePerGramTzs] = useState('')
  const [totalValueTzs, setTotalValueTzs] = useState('')
  const [decision, setDecision] = useState<'agreed' | 'disputed'>('agreed')
  const [resultDate, setResultDate] = useState(new Date().toISOString().slice(0, 10))
  const [notes, setNotes] = useState('')

  function load() {
    if (!id) return
    getRefineryBatch(id)
      .then(setBatch)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load batch'))
  }

  useEffect(load, [id])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!id) return
    setError(null)
    setSubmitting(true)
    try {
      await createRefineryResult(id, {
        meltedWeightGrams,
        purityPercent,
        fineWeightGrams,
        pricePerGramTzs,
        totalValueTzs,
        decision,
        resultDate,
        notes,
      })
      load()
      setMeltedWeightGrams('')
      setPurityPercent('')
      setFineWeightGrams('')
      setPricePerGramTzs('')
      setTotalValueTzs('')
      setNotes('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record refinery result')
    } finally {
      setSubmitting(false)
    }
  }

  if (!batch) {
    return (
      <>
        <PageHeader title="Refinery Batch" />
        {error && <p className="text-sm font-medium text-red-600">{error}</p>}
      </>
    )
  }

  return (
    <>
      <PageHeader
        title={batch.batchRef}
        description={`${batch.sellerName} · ${batch.refineryName}`}
        action={
          <div className="flex items-center gap-3">
            <Link to="/processes/refinery-batches" className="text-sm font-semibold text-navy-700 hover:text-gold-600">
              &larr; All batches
            </Link>
            <span className={`rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${STATUS_STYLES[batch.status]}`}>
              {batch.status}
            </span>
          </div>
        }
      />

      <div className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-md border border-border bg-surface p-6 shadow-sm">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink-muted">Receiving</h2>
          <dl className="grid grid-cols-2 gap-y-3 text-sm">
            <dt className="text-ink-muted">Gold type</dt>
            <dd className="text-right font-medium text-navy-900">{batch.goldType ?? '—'}</dd>
            <dt className="text-ink-muted">Received weight</dt>
            <dd className="text-right font-medium text-navy-900">{batch.receivedWeightGrams.toLocaleString()} g</dd>
            <dt className="text-ink-muted">Received date</dt>
            <dd className="text-right font-medium text-navy-900">{batch.receivedAt}</dd>
          </dl>
        </div>

        <div className="rounded-md border border-border bg-surface p-6 shadow-sm">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink-muted">
            Consolidated permits ({batch.permits.length})
          </h2>
          <ul className="flex flex-col gap-2 text-sm">
            {batch.permits.map((p) => (
              <li key={p.id} className="flex items-center justify-between">
                <span className="font-medium text-navy-900">{p.permitNo}</span>
                <span className="text-ink-muted">
                  {p.holderName} &middot; {p.netWeightKg} kg
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="mb-6 rounded-md border border-border bg-surface p-6 shadow-sm">
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-ink-muted">Refinery results</h2>
        {batch.results.length === 0 && <p className="text-sm text-ink-muted">No results recorded yet.</p>}
        <div className="flex flex-col gap-3">
          {batch.results.map((r) => (
            <div key={r.id} className="rounded-md border border-border bg-surface-alt p-4 text-sm">
              <div className="flex items-center justify-between">
                <p className="font-semibold text-navy-900">
                  {r.fineWeightGrams.toLocaleString()} g fine &middot; {r.purityPercent}% purity
                </p>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                    r.decision === 'agreed' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
                  }`}
                >
                  {r.decision === 'agreed' ? 'Agreed' : 'Disputed'}
                </span>
              </div>
              <p className="mt-1 text-ink-muted">
                Melted {r.meltedWeightGrams.toLocaleString()} g on {r.resultDate}
                {r.totalValueTzs !== null && ` · TZS ${r.totalValueTzs.toLocaleString()}`}
              </p>
              {r.notes && <p className="mt-1 text-ink-muted">{r.notes}</p>}
            </div>
          ))}
        </div>
      </div>

      {batch.status !== 'agreed' && (
        <form onSubmit={handleSubmit} className="rounded-md border border-border bg-surface p-6 shadow-sm">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-ink-muted">
            {batch.results.length > 0 ? 'Record a new sample result' : 'Record melting & sampling result'}
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="meltedWeightGrams" className={labelClass}>
                Melted weight (g)
              </label>
              <input
                id="meltedWeightGrams"
                type="number"
                step="0.0001"
                min="0"
                value={meltedWeightGrams}
                onChange={(e) => setMeltedWeightGrams(e.target.value)}
                required
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="purityPercent" className={labelClass}>
                Purity (%)
              </label>
              <input
                id="purityPercent"
                type="number"
                step="0.001"
                min="0"
                max="100"
                value={purityPercent}
                onChange={(e) => setPurityPercent(e.target.value)}
                required
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="fineWeightGrams" className={labelClass}>
                Fine weight (g)
              </label>
              <input
                id="fineWeightGrams"
                type="number"
                step="0.0001"
                min="0"
                value={fineWeightGrams}
                onChange={(e) => setFineWeightGrams(e.target.value)}
                required
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="pricePerGramTzs" className={labelClass}>
                Price/gram (TZS)
              </label>
              <input
                id="pricePerGramTzs"
                type="number"
                step="0.01"
                min="0"
                value={pricePerGramTzs}
                onChange={(e) => setPricePerGramTzs(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="totalValueTzs" className={labelClass}>
                Total value (TZS)
              </label>
              <input
                id="totalValueTzs"
                type="number"
                step="0.01"
                min="0"
                value={totalValueTzs}
                onChange={(e) => setTotalValueTzs(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="resultDate" className={labelClass}>
                Result date
              </label>
              <input
                id="resultDate"
                type="date"
                value={resultDate}
                onChange={(e) => setResultDate(e.target.value)}
                required
                className={inputClass}
              />
            </div>
          </div>

          <fieldset className="mt-4">
            <legend className={labelClass}>Seller decision</legend>
            <div className="mt-2 flex gap-6">
              <label className="flex items-center gap-2 text-sm text-ink">
                <input
                  type="radio"
                  name="decision"
                  checked={decision === 'agreed'}
                  onChange={() => setDecision('agreed')}
                />
                Agree with results
              </label>
              <label className="flex items-center gap-2 text-sm text-ink">
                <input
                  type="radio"
                  name="decision"
                  checked={decision === 'disputed'}
                  onChange={() => setDecision('disputed')}
                />
                Dispute - take sample to another refinery
              </label>
            </div>
          </fieldset>

          <div className="mt-4">
            <label htmlFor="notes" className={labelClass}>
              Notes
            </label>
            <input id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} className={inputClass} />
          </div>

          {error && (
            <p role="alert" className="mt-4 text-sm font-medium text-red-600">
              {error}
            </p>
          )}

          <Button type="submit" disabled={submitting} className="mt-5">
            {submitting ? 'Saving…' : 'Record result'}
          </Button>
        </form>
      )}
    </>
  )
}
