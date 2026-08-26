import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../../components/ui/Button'
import { PageHeader } from '../../../components/ui/PageHeader'
import { useAuth } from '../../../context/AuthContext'
import {
  createRefineryBatch,
  getRefineries,
  getTransportationPermits,
  type Refinery,
  type TransportationPermit,
} from '../../../lib/api'

const inputClass =
  'mt-1 w-full rounded-md border border-border bg-surface-alt px-3 py-2 text-sm outline-none focus:border-navy-700'
const labelClass = 'text-sm font-medium text-ink'

export function RefineryBatchNew() {
  const { user } = useAuth()
  const canReceive = (user?.roles ?? []).includes('Refinery Receiving')
  const lockedRefineryId = canReceive ? (user?.refineryId ?? '') : ''

  const [batchRef, setBatchRef] = useState('')
  const [refineryId, setRefineryId] = useState(lockedRefineryId)
  const [goldType, setGoldType] = useState('')
  const [receivedWeightGrams, setReceivedWeightGrams] = useState('')
  const [receivedAt, setReceivedAt] = useState(new Date().toISOString().slice(0, 10))
  const [selectedPermitIds, setSelectedPermitIds] = useState<string[]>([])

  const [refineries, setRefineries] = useState<Refinery[]>([])
  const [availablePermits, setAvailablePermits] = useState<TransportationPermit[]>([])
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    getRefineries()
      .then(setRefineries)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load refineries'))
  }, [])

  useEffect(() => {
    setSelectedPermitIds([])
    if (!refineryId) {
      setAvailablePermits([])
      return
    }
    getTransportationPermits({ destinationRefineryId: refineryId, status: 'in_transit' })
      .then(setAvailablePermits)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load permits'))
  }, [refineryId])

  const selectedPermits = availablePermits.filter((p) => selectedPermitIds.includes(p.id))
  const lockedSellerId = selectedPermits[0]?.sellerId ?? null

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
    if (!lockedSellerId) {
      setError('Selected permits must belong to a single seller.')
      return
    }

    setSubmitting(true)
    try {
      const batch = await createRefineryBatch({
        batchRef,
        refineryId,
        sellerId: lockedSellerId,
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

      {!canReceive && (
        <div className="mb-6 rounded-md border border-dashed border-gold-500 bg-gold-100 px-4 py-3 text-sm text-navy-900">
          You don't hold the <strong>Refinery Receiving</strong> role for a refinery, so you can browse expected
          shipments here but can't record a receiving.
        </div>
      )}

      <form onSubmit={handleSubmit} className="max-w-3xl rounded-md border border-border bg-surface p-6 shadow-sm">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="batchRef" className={labelClass}>
              Receipt No.
            </label>
            <input id="batchRef" value={batchRef} onChange={(e) => setBatchRef(e.target.value)} required className={inputClass} />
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
              disabled={canReceive}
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
            {refineryId
              ? lockedSellerId
                ? `Showing shipments to this refinery. Only ${selectedPermits[0]?.sellerName} permits can be added to this batch - unselect them to switch sellers.`
                : 'All permits in transit to this refinery, from every seller. Selecting one locks the batch to that seller.'
              : 'Select a refinery to see the shipments expected there.'}
          </p>

          <div className="mt-3 flex flex-col gap-2">
            {availablePermits.map((p) => {
              const disabledByOtherSeller = lockedSellerId !== null && p.sellerId !== lockedSellerId
              return (
                <label
                  key={p.id}
                  className={`flex items-center gap-3 rounded-md border border-border bg-surface-alt px-4 py-3 text-sm ${
                    disabledByOtherSeller ? 'opacity-50' : ''
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={selectedPermitIds.includes(p.id)}
                    disabled={disabledByOtherSeller}
                    onChange={() => togglePermit(p.id)}
                  />
                  <span className="font-semibold text-navy-900">{p.permitNo}</span>
                  <span className="text-ink-muted">
                    {p.sellerName} &middot; {p.holderName} &middot; {p.netWeightKg} kg
                  </span>
                </label>
              )
            })}
            {refineryId && availablePermits.length === 0 && (
              <p className="text-sm text-ink-muted">No shipments in transit to this refinery.</p>
            )}
          </div>
        </div>

        {error && (
          <p role="alert" className="mt-5 text-sm font-medium text-red-600">
            {error}
          </p>
        )}

        <Button type="submit" disabled={submitting || !canReceive} className="mt-6">
          {submitting ? 'Recording…' : 'Record receiving'}
        </Button>
      </form>
    </>
  )
}
