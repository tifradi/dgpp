import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../../components/ui/Button'
import { PageHeader } from '../../../components/ui/PageHeader'
import {
  createRefineryBatch,
  getRefineries,
  getSellers,
  getTransportationPermits,
  type Refinery,
  type Seller,
  type TransportationPermit,
} from '../../../lib/api'

const inputClass =
  'mt-1 w-full rounded-md border border-border bg-surface-alt px-3 py-2 text-sm outline-none focus:border-navy-700'
const labelClass = 'text-sm font-medium text-ink'

export function RefineryBatchNew() {
  const [batchRef, setBatchRef] = useState('')
  const [refineryId, setRefineryId] = useState('')
  const [sellerId, setSellerId] = useState('')
  const [goldType, setGoldType] = useState('')
  const [receivedWeightGrams, setReceivedWeightGrams] = useState('')
  const [receivedAt, setReceivedAt] = useState(new Date().toISOString().slice(0, 10))
  const [selectedPermitIds, setSelectedPermitIds] = useState<string[]>([])

  const [refineries, setRefineries] = useState<Refinery[]>([])
  const [sellers, setSellers] = useState<Seller[]>([])
  const [availablePermits, setAvailablePermits] = useState<TransportationPermit[]>([])
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    getRefineries()
      .then(setRefineries)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load refineries'))
    getSellers()
      .then((all) => setSellers(all.filter((s) => s.status === 'active')))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load sellers'))
  }, [])

  useEffect(() => {
    setSelectedPermitIds([])
    if (!sellerId || !refineryId) {
      setAvailablePermits([])
      return
    }
    getTransportationPermits({ sellerId, destinationRefineryId: refineryId, status: 'in_transit' })
      .then(setAvailablePermits)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load permits'))
  }, [sellerId, refineryId])

  function togglePermit(permitId: string) {
    setSelectedPermitIds((prev) =>
      prev.includes(permitId) ? prev.filter((id) => id !== permitId) : [...prev, permitId],
    )
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)

    if (selectedPermitIds.length === 0) {
      setError('Select at least one transportation permit to consolidate into this batch.')
      return
    }

    setSubmitting(true)
    try {
      const batch = await createRefineryBatch({
        batchRef,
        refineryId,
        sellerId,
        goldType,
        receivedWeightGrams,
        receivedAt,
        permitIds: selectedPermitIds,
      })
      navigate(`/processes/refinery-batches/${batch.id}`, { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record receiving')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Refinery Receiving"
        description="Consolidate one or more granted permits into a single lot received at the refinery."
      />

      <form onSubmit={handleSubmit} className="max-w-3xl rounded-md border border-border bg-surface p-6 shadow-sm">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="batchRef" className={labelClass}>
              Receipt No.
            </label>
            <input id="batchRef" value={batchRef} onChange={(e) => setBatchRef(e.target.value)} required className={inputClass} />
          </div>
          <div>
            <label htmlFor="sellerId" className={labelClass}>
              Seller
            </label>
            <select id="sellerId" value={sellerId} onChange={(e) => setSellerId(e.target.value)} required className={inputClass}>
              <option value="">Select a seller…</option>
              {sellers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="refineryId" className={labelClass}>
              Refinery
            </label>
            <select
              id="refineryId"
              value={refineryId}
              onChange={(e) => setRefineryId(e.target.value)}
              required
              className={inputClass}
            >
              <option value="">Select a refinery…</option>
              {refineries.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="goldType" className={labelClass}>
              Gold type
            </label>
            <input
              id="goldType"
              placeholder="e.g. Small pieces"
              value={goldType}
              onChange={(e) => setGoldType(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="receivedWeightGrams" className={labelClass}>
              Received weight (grams)
            </label>
            <input
              id="receivedWeightGrams"
              type="number"
              step="0.0001"
              min="0"
              value={receivedWeightGrams}
              onChange={(e) => setReceivedWeightGrams(e.target.value)}
              required
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="receivedAt" className={labelClass}>
              Received date
            </label>
            <input
              id="receivedAt"
              type="date"
              value={receivedAt}
              onChange={(e) => setReceivedAt(e.target.value)}
              required
              className={inputClass}
            />
          </div>
        </div>

        <div className="mt-8">
          <h2 className="text-sm font-semibold text-navy-900">Expected shipments (in transit)</h2>
          <p className="mt-1 text-xs text-ink-muted">
            {sellerId && refineryId
              ? 'Permits from this seller in transit to this refinery, not yet received.'
              : 'Select a seller and a refinery to see the shipments expected here.'}
          </p>

          <div className="mt-3 flex flex-col gap-2">
            {availablePermits.map((p) => (
              <label
                key={p.id}
                className="flex items-center gap-3 rounded-md border border-border bg-surface-alt px-4 py-3 text-sm"
              >
                <input
                  type="checkbox"
                  checked={selectedPermitIds.includes(p.id)}
                  onChange={() => togglePermit(p.id)}
                />
                <span className="font-semibold text-navy-900">{p.permitNo}</span>
                <span className="text-ink-muted">
                  {p.holderName} &middot; {p.netWeightKg} kg
                </span>
              </label>
            ))}
            {sellerId && refineryId && availablePermits.length === 0 && (
              <p className="text-sm text-ink-muted">No shipments in transit from this seller to this refinery.</p>
            )}
          </div>
        </div>

        {error && (
          <p role="alert" className="mt-5 text-sm font-medium text-red-600">
            {error}
          </p>
        )}

        <Button type="submit" disabled={submitting} className="mt-6">
          {submitting ? 'Recording…' : 'Record receiving'}
        </Button>
      </form>
    </>
  )
}
