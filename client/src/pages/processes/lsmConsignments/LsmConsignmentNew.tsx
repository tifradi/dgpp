import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '../../../components/ui/Button'
import { PageHeader } from '../../../components/ui/PageHeader'
import { useAuth } from '../../../context/AuthContext'
import {
  createLsmConsignment,
  getMineralTypes,
  getTransportationPermits,
  type MineralType,
  type TransportationPermit,
} from '../../../lib/api'

const inputClass =
  'mt-1 w-full rounded-md border border-border bg-surface-alt px-3 py-2 text-sm outline-none focus:border-navy-700'
const labelClass = 'text-sm font-medium text-ink'

const PREPAYMENT_RATE = 0.95

function formatTzs(amount: number): string {
  return new Intl.NumberFormat('en-TZ', { maximumFractionDigits: 0 }).format(amount)
}

export function LsmConsignmentNew() {
  const { user } = useAuth()
  const canRecord = (user?.roles ?? []).includes('LSM Officer')

  const [permitId, setPermitId] = useState('')
  const [mineralTypeId, setMineralTypeId] = useState('')
  const [pricePerGramTzs, setPricePerGramTzs] = useState('')
  const [weightGrams, setWeightGrams] = useState('')
  const [permits, setPermits] = useState<TransportationPermit[]>([])
  const [mineralTypes, setMineralTypes] = useState<MineralType[]>([])
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [createdInvoiceNo, setCreatedInvoiceNo] = useState<string | null>(null)
  const navigate = useNavigate()

  useEffect(() => {
    if (!user?.lsmSellerId) return
    getTransportationPermits({ sellerId: user.lsmSellerId, status: 'in_transit' })
      .then((all) => setPermits(all.filter((p) => p.destinationType === 'refinery')))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load permits'))
    getMineralTypes()
      .then((all) => setMineralTypes(all.filter((t) => t.status === 'active')))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load mineral types'))
  }, [user?.lsmSellerId])

  const price = Number(pricePerGramTzs)
  const weight = Number(weightGrams)
  const totalValue = Number.isFinite(price) && Number.isFinite(weight) ? price * weight : null
  const prepaymentAmount = totalValue === null ? null : totalValue * PREPAYMENT_RATE

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      const consignment = await createLsmConsignment({ permitId, mineralTypeId, pricePerGramTzs, weightGrams })
      setCreatedInvoiceNo(`PP-${consignment.permitNo}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record consignment')
    } finally {
      setSubmitting(false)
    }
  }

  if (createdInvoiceNo) {
    return (
      <>
        <PageHeader title="Consignment recorded" />
        <div className="max-w-xl rounded-md border border-emerald-200 bg-emerald-50 p-6 text-sm text-emerald-800">
          <p>
            The consignment was recorded and prepayment invoice <strong>{createdInvoiceNo}</strong> was raised for
            95% of its declared value.
          </p>
          <div className="mt-4 flex gap-3">
            <Button onClick={() => navigate('/processes/lsm-consignments')}>View consignments</Button>
            <Link to="/invoices" className="text-sm font-semibold text-navy-700 hover:text-gold-600 self-center">
              View invoices →
            </Link>
          </div>
        </div>
      </>
    )
  }

  return (
    <>
      <PageHeader
        title="Record Consignment"
        description="Declares gold you intend to send to a refinery - raises a 95% prepayment invoice to the Bank of Tanzania."
      />

      {!canRecord && (
        <div className="mb-6 rounded-md border border-dashed border-gold-500 bg-gold-100 px-4 py-3 text-sm text-navy-900">
          You don't hold the <strong>LSM Officer</strong> role, so you can review this form but can't record a
          consignment.
        </div>
      )}

      <form onSubmit={handleSubmit} className="max-w-2xl rounded-md border border-border bg-surface p-6 shadow-sm">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="permitId" className={labelClass}>
              Transportation permit
            </label>
            <select id="permitId" value={permitId} onChange={(e) => setPermitId(e.target.value)} required className={inputClass}>
              <option value="">Select a permit…</option>
              {permits.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.permitNo} &middot; {p.netWeightKg} kg &middot; to {p.refineryName}
                </option>
              ))}
            </select>
            {permits.length === 0 && (
              <p className="mt-1 text-xs text-ink-muted">
                No in-transit permits to a refinery yet. Grant one under{' '}
                <Link to="/processes/permits/new" className="font-semibold text-navy-700 hover:text-gold-600">
                  Gold Registration
                </Link>
                .
              </p>
            )}
          </div>
          <div>
            <label htmlFor="mineralTypeId" className={labelClass}>
              Item
            </label>
            <select
              id="mineralTypeId"
              value={mineralTypeId}
              onChange={(e) => setMineralTypeId(e.target.value)}
              required
              className={inputClass}
            >
              <option value="">Select a mineral type…</option>
              {mineralTypes.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="weightGrams" className={labelClass}>
              Weight (g)
            </label>
            <input
              id="weightGrams"
              type="number"
              step="0.001"
              min="0"
              value={weightGrams}
              onChange={(e) => setWeightGrams(e.target.value)}
              required
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="pricePerGramTzs" className={labelClass}>
              Price/g (TZS)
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
          <div>
            <label className={labelClass}>Total value (TZS)</label>
            <input
              value={totalValue === null ? '' : formatTzs(totalValue)}
              placeholder="—"
              disabled
              readOnly
              className={`${inputClass} cursor-not-allowed text-ink-muted`}
            />
          </div>
        </div>

        {prepaymentAmount !== null && (
          <div className="mt-5 rounded-md border border-gold-500 bg-gold-100 px-4 py-3 text-sm text-navy-900">
            This will raise a prepayment invoice for <strong>TZS {formatTzs(prepaymentAmount)}</strong> (95% of the
            declared total value).
          </div>
        )}

        {error && (
          <p role="alert" className="mt-5 text-sm font-medium text-red-600">
            {error}
          </p>
        )}

        <Button type="submit" disabled={submitting || !canRecord} className="mt-6">
          {submitting ? 'Recording…' : 'Record consignment'}
        </Button>
      </form>
    </>
  )
}
