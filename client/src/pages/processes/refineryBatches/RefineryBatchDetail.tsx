import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { PageHeader } from '../../../components/ui/PageHeader'
import { Button } from '../../../components/ui/Button'
import { useAuth } from '../../../context/AuthContext'
import {
  createRefineryResult,
  generateStandardInvoice,
  getMineralPrices,
  getMineralTypes,
  getRefineryBatch,
  type MineralType,
  type RefineryBatchDetail as BatchDetail,
} from '../../../lib/api'
import { RefineryResultsTable } from './RefineryResultsTable'

const inputClass =
  'mt-1 w-full rounded-md border border-border bg-surface-alt px-3 py-2 text-sm outline-none focus:border-navy-700'
const labelClass = 'text-sm font-medium text-ink'

const STATUS_STYLES: Record<BatchDetail['status'], string> = {
  received: 'bg-slate-200 text-slate-800',
  agreed: 'bg-emerald-100 text-emerald-700',
  disputed: 'bg-red-100 text-red-700',
}

function formatTzs(amount: number): string {
  return new Intl.NumberFormat('en-TZ', { maximumFractionDigits: 0 }).format(amount)
}

interface ItemFormRow {
  key: number
  mineralTypeId: string
  mineralTypeName: string
  /** True for a mineral already declared on the batch's received permits - its type can't be changed here. */
  mineralLocked: boolean
  meltedWeightGrams: string
  purityPercent: string
  pricePerGramTzs: string
  priceResolved: boolean
}

let nextRowKey = 1

function receivedRow(mineralTypeId: string, mineralTypeName: string): ItemFormRow {
  return {
    key: nextRowKey++,
    mineralTypeId,
    mineralTypeName,
    mineralLocked: true,
    meltedWeightGrams: '',
    purityPercent: '',
    pricePerGramTzs: '',
    priceResolved: false,
  }
}

function blankRow(): ItemFormRow {
  return {
    key: nextRowKey++,
    mineralTypeId: '',
    mineralTypeName: '',
    mineralLocked: false,
    meltedWeightGrams: '',
    purityPercent: '',
    pricePerGramTzs: '',
    priceResolved: false,
  }
}

function initialRows(receivedMinerals: { id: string; name: string }[]): ItemFormRow[] {
  return receivedMinerals.length > 0 ? receivedMinerals.map((m) => receivedRow(m.id, m.name)) : [blankRow()]
}

function rowFineWeight(row: ItemFormRow): number | null {
  const melted = Number(row.meltedWeightGrams)
  const purity = Number(row.purityPercent)
  if (!Number.isFinite(melted) || !Number.isFinite(purity)) return null
  return melted * (purity / 100)
}

function rowTotalValue(row: ItemFormRow): number | null {
  const fine = rowFineWeight(row)
  const price = Number(row.pricePerGramTzs)
  if (fine === null || !Number.isFinite(price)) return null
  return fine * price
}

function ResultForm({
  batchId,
  resultCount,
  onRecorded,
}: {
  batchId: string
  resultCount: number
  onRecorded: () => void
}) {
  const [mineralTypes, setMineralTypes] = useState<MineralType[]>([])
  const [rows, setRows] = useState<ItemFormRow[]>([blankRow()])
  const [decision, setDecision] = useState<'agreed' | 'disputed'>('agreed')
  const [resultDate, setResultDate] = useState(new Date().toISOString().slice(0, 10))
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    getMineralTypes()
      .then((all) => setMineralTypes(all.filter((t) => t.status === 'active')))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load mineral types'))
  }, [])

  function updateRow(key: number, patch: Partial<ItemFormRow>) {
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)))
  }

  async function handleMineralChange(key: number, mineralTypeId: string) {
    updateRow(key, { mineralTypeId })
    if (!mineralTypeId) return
    try {
      const prices = await getMineralPrices({ mineralTypeId, date: resultDate })
      const priceToday = prices.find((p) => p.priceDate === resultDate)
      if (priceToday) {
        updateRow(key, { pricePerGramTzs: String(priceToday.pricePerGramTzs), priceLocked: true })
      } else {
        updateRow(key, { pricePerGramTzs: '', priceLocked: false })
      }
    } catch {
      updateRow(key, { priceLocked: false })
    }
  }

  function addRow() {
    setRows((prev) => [...prev, blankRow()])
  }

  function removeRow(key: number) {
    setRows((prev) => prev.filter((r) => r.key !== key))
  }

  const totalValuePayable = rows.reduce((sum, r) => sum + (rowTotalValue(r) ?? 0), 0)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      await createRefineryResult(batchId, {
        decision,
        resultDate,
        notes,
        items: rows.map((r) => ({
          mineralTypeId: r.mineralTypeId,
          meltedWeightGrams: r.meltedWeightGrams,
          purityPercent: r.purityPercent,
          pricePerGramTzs: r.pricePerGramTzs,
        })),
      })
      onRecorded()
      setRows([blankRow()])
      setNotes('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record refinery result')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="rounded-md border border-border bg-surface p-6 shadow-sm">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-muted">
          {resultCount > 0 ? 'Record a new sample result' : 'Record melting & sampling result'}
        </h2>
        <Link to="/mineral-prices" className="text-sm font-semibold text-navy-700 hover:text-gold-600">
          Manage mineral prices
        </Link>
      </div>

      <div className="mb-4">
        <label htmlFor="resultDate" className={labelClass}>
          Result date
        </label>
        <input
          id="resultDate"
          type="date"
          value={resultDate}
          onChange={(e) => setResultDate(e.target.value)}
          required
          className={`${inputClass} max-w-xs`}
        />
      </div>

      <div className="overflow-x-auto rounded-md border border-border">
        <table className="w-full text-left text-sm">
          <thead className="bg-navy-900 text-white">
            <tr>
              <th className="px-3 py-2 font-medium">Item</th>
              <th className="px-3 py-2 font-medium">Price (TZS/g)</th>
              <th className="px-3 py-2 font-medium">After melting (g)</th>
              <th className="px-3 py-2 font-medium">Purity (%)</th>
              <th className="px-3 py-2 font-medium">Fine weight (g)</th>
              <th className="px-3 py-2 font-medium">Total value (TZS)</th>
              <th className="px-3 py-2 font-medium" />
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const fine = rowFineWeight(row)
              const total = rowTotalValue(row)
              return (
                <tr key={row.key} className="odd:bg-surface even:bg-surface-alt">
                  <td className="px-3 py-2">
                    <select
                      value={row.mineralTypeId}
                      onChange={(e) => handleMineralChange(row.key, e.target.value)}
                      required
                      className={inputClass}
                    >
                      <option value="">Select…</option>
                      {mineralTypes.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={row.pricePerGramTzs}
                      onChange={(e) => updateRow(row.key, { pricePerGramTzs: e.target.value })}
                      disabled={row.priceLocked}
                      placeholder={row.mineralTypeId ? 'No price on file' : ''}
                      required
                      className={`${inputClass} ${row.priceLocked ? 'cursor-not-allowed text-ink-muted' : ''}`}
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      step="0.0001"
                      min="0"
                      value={row.meltedWeightGrams}
                      onChange={(e) => updateRow(row.key, { meltedWeightGrams: e.target.value })}
                      required
                      className={inputClass}
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      step="0.001"
                      min="0"
                      max="100"
                      value={row.purityPercent}
                      onChange={(e) => updateRow(row.key, { purityPercent: e.target.value })}
                      required
                      className={inputClass}
                    />
                  </td>
                  <td className="px-3 py-2 text-ink-muted">{fine === null ? '—' : fine.toLocaleString()}</td>
                  <td className="px-3 py-2 text-ink-muted">{total === null ? '—' : formatTzs(total)}</td>
                  <td className="px-3 py-2 text-right">
                    {rows.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeRow(row.key)}
                        className="font-semibold text-navy-700 hover:text-gold-600"
                      >
                        Remove
                      </button>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
          <tfoot>
            <tr className="bg-surface-alt font-semibold">
              <td colSpan={5} className="px-3 py-2 text-right text-navy-900">
                Total value to be paid
              </td>
              <td className="px-3 py-2 text-navy-900">TZS {formatTzs(totalValuePayable)}</td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>

      <Button type="button" variant="ghost" onClick={addRow} className="mt-3">
        + Add another item
      </Button>

      <fieldset className="mt-5">
        <legend className={labelClass}>Seller decision</legend>
        <div className="mt-2 flex gap-6">
          <label className="flex items-center gap-2 text-sm text-ink">
            <input type="radio" name="decision" checked={decision === 'agreed'} onChange={() => setDecision('agreed')} />
            Agree with results
          </label>
          <label className="flex items-center gap-2 text-sm text-ink">
            <input type="radio" name="decision" checked={decision === 'disputed'} onChange={() => setDecision('disputed')} />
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
  )
}

export function RefineryBatchDetail() {
  const { id } = useParams<{ id: string }>()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [batch, setBatch] = useState<BatchDetail | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [generatingFor, setGeneratingFor] = useState<string | null>(null)
  const [generatedInvoiceNo, setGeneratedInvoiceNo] = useState<string | null>(null)

  async function handleGenerateStandardInvoice(agreementId: string) {
    setGeneratingFor(agreementId)
    setError(null)
    try {
      const invoice = await generateStandardInvoice(agreementId)
      setGeneratedInvoiceNo(invoice.invoiceNo)
      load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate standard invoice')
    } finally {
      setGeneratingFor(null)
    }
  }

  function load() {
    if (!id) return
    getRefineryBatch(id)
      .then(setBatch)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load batch'))
  }

  useEffect(load, [id])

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
        <RefineryResultsTable results={batch.results} />

        {generatedInvoiceNo && (
          <div className="mt-4 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            Standard invoice <strong>{generatedInvoiceNo}</strong> was raised, applied against the seller's
            prepayment.
          </div>
        )}

        {batch.results.some((r) => r.decision === 'agreed' && !r.hasAgreement) && (
          <div className="mt-4 flex flex-col gap-2">
            {batch.results
              .filter((r) => r.decision === 'agreed' && !r.hasAgreement)
              .map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between rounded-md border border-dashed border-gold-500 bg-gold-100 px-4 py-3"
                >
                  <p className="text-sm text-navy-900">
                    Result from {r.resultDate} is agreed but has no Gold Purchase Agreement yet.
                  </p>
                  <Button onClick={() => navigate('/processes/agreements/new', { state: { resultId: r.id } })}>
                    Create Gold Purchase Agreement
                  </Button>
                </div>
              ))}
          </div>
        )}

        {batch.sellerType === 'LSM' &&
          batch.results.some((r) => r.hasAgreement && !r.hasStandardInvoice) && (
            <div className="mt-4 flex flex-col gap-2">
              {batch.results
                .filter((r) => r.hasAgreement && !r.hasStandardInvoice)
                .map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between rounded-md border border-dashed border-navy-300 bg-navy-50 px-4 py-3"
                  >
                    <p className="text-sm text-navy-900">
                      Result from {r.resultDate} has an agreement but no standard invoice yet.
                    </p>
                    <Button
                      disabled={generatingFor === r.agreementId}
                      onClick={() => r.agreementId && handleGenerateStandardInvoice(r.agreementId)}
                    >
                      {generatingFor === r.agreementId ? 'Generating…' : 'Generate standard invoice'}
                    </Button>
                  </div>
                ))}
            </div>
          )}
      </div>

      {batch.status !== 'agreed' &&
        ((user?.roles ?? []).includes('Refinery Results') && user?.refineryId === batch.refineryId ? (
          <ResultForm batchId={batch.id} resultCount={batch.results.length} onRecorded={load} />
        ) : (
          <p className="rounded-md border border-dashed border-gold-500 bg-gold-100 px-4 py-3 text-sm text-navy-900">
            You don't hold the <strong>Refinery Results</strong> role for this refinery, so results can't be
            recorded from here.
          </p>
        ))}
    </>
  )
}
