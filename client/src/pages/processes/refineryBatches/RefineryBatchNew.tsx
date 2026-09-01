import { useEffect, useMemo, useState, type FormEvent } from 'react'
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
  'mt-1 w-full rounded-md border border-border bg-surface-alt px-3 py-2 text-sm outline-none focus:border-navy-700 disabled:cursor-not-allowed disabled:opacity-60'
const labelClass = 'text-sm font-medium text-ink'

interface ItemRowState {
  witnessedGrossWeightGrams: string
  witnessedNetWeightGrams: string
}

export function RefineryBatchNew() {
  const { user } = useAuth()
  const canReceive = (user?.roles ?? []).includes('Refinery Receiving')
  const lockedRefineryId = canReceive ? (user?.refineryId ?? '') : ''

  const [batchRef, setBatchRef] = useState('')
  const [reference, setReference] = useState('')
  const [refineryId, setRefineryId] = useState(lockedRefineryId)
  const [sellerId, setSellerId] = useState('')
  const [receivedAt, setReceivedAt] = useState(new Date().toISOString().slice(0, 10))
  const [receivedTime, setReceivedTime] = useState('')
  const [broughtByName, setBroughtByName] = useState('')
  const [witnessName, setWitnessName] = useState('')
  const [refineryRepresentativeName, setRefineryRepresentativeName] = useState('')

  const [refineries, setRefineries] = useState<Refinery[]>([])
  const [availablePermits, setAvailablePermits] = useState<TransportationPermit[]>([])
  const [selectedPermitIds, setSelectedPermitIds] = useState<string[]>([])
  const [itemsByPermit, setItemsByPermit] = useState<Record<string, ItemRowState>>({})
  const [permitSearch, setPermitSearch] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    getRefineries()
      .then(setRefineries)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load refineries'))
  }, [])

  useEffect(() => {
    setSellerId('')
    setSelectedPermitIds([])
    setItemsByPermit({})
    if (!refineryId) {
      setAvailablePermits([])
      return
    }
    getTransportationPermits({ destinationRefineryId: refineryId, status: 'in_transit' })
      .then(setAvailablePermits)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load permits'))
  }, [refineryId])

  const sellers = useMemo(() => {
    const map = new Map<string, { id: string; name: string; licenseNo: string | null }>()
    for (const p of availablePermits) {
      if (!map.has(p.sellerId)) {
        map.set(p.sellerId, { id: p.sellerId, name: p.sellerName, licenseNo: p.holderLicenseNo })
      }
    }
    return Array.from(map.values())
  }, [availablePermits])

  const sellerPermits = availablePermits.filter((p) => p.sellerId === sellerId)
  const filteredSellerPermits = useMemo(() => {
    const query = permitSearch.trim().toLowerCase()
    if (!query) return sellerPermits
    return sellerPermits.filter(
      (p) => p.permitNo.toLowerCase().includes(query) || p.mineralTypeName.toLowerCase().includes(query),
    )
  }, [sellerPermits, permitSearch])

  function handleSellerChange(newSellerId: string) {
    setSellerId(newSellerId)
    setSelectedPermitIds([])
    setItemsByPermit({})
    setPermitSearch('')
  }

  function togglePermit(permitId: string) {
    setSelectedPermitIds((prev) => {
      if (prev.includes(permitId)) {
        setItemsByPermit((items) => {
          const next = { ...items }
          delete next[permitId]
          return next
        })
        return prev.filter((id) => id !== permitId)
      }
      setItemsByPermit((items) => ({
        ...items,
        [permitId]: { witnessedGrossWeightGrams: '', witnessedNetWeightGrams: '' },
      }))
      return [...prev, permitId]
    })
  }

  function updateItem(permitId: string, patch: Partial<ItemRowState>) {
    setItemsByPermit((prev) => ({ ...prev, [permitId]: { ...prev[permitId], ...patch } }))
  }

  const totalNetWeight = selectedPermitIds.reduce(
    (sum, id) => sum + (Number(itemsByPermit[id]?.witnessedNetWeightGrams) || 0),
    0,
  )

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)

    if (!sellerId) {
      setError('Select who the shipment is received from.')
      return
    }
    if (selectedPermitIds.length === 0) {
      setError('Select at least one permit to consolidate into this receipt.')
      return
    }
    for (const id of selectedPermitIds) {
      const item = itemsByPermit[id]
      const gross = Number(item?.witnessedGrossWeightGrams)
      const net = Number(item?.witnessedNetWeightGrams)
      if (!Number.isFinite(gross) || gross <= 0 || !Number.isFinite(net) || net <= 0) {
        setError('Enter a witnessed gross and net weight for every selected permit.')
        return
      }
      if (net > gross) {
        setError('Witnessed net weight cannot exceed the witnessed gross weight.')
        return
      }
    }

    setSubmitting(true)
    try {
      const batch = await createRefineryBatch({
        batchRef,
        reference,
        refineryId,
        sellerId,
        receivedAt,
        receivedTime,
        broughtByName,
        witnessName,
        refineryRepresentativeName,
        items: selectedPermitIds.map((id) => ({
          permitId: id,
          witnessedGrossWeightGrams: itemsByPermit[id].witnessedGrossWeightGrams,
          witnessedNetWeightGrams: itemsByPermit[id].witnessedNetWeightGrams,
        })),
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
        description="Record a receipt for gold received from a seller, with a witnessed weight for each item."
      />

      {!canReceive && (
        <div className="mb-6 rounded-md border border-dashed border-gold-500 bg-gold-100 px-4 py-3 text-sm text-navy-900">
          You don't hold the <strong>Refinery Receiving</strong> role for a refinery, so you can browse expected
          shipments here but can't record a receiving.
        </div>
      )}

      <form onSubmit={handleSubmit} className="max-w-4xl rounded-md border border-border bg-surface p-6 shadow-sm">
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-ink-muted">Receipt details</h2>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="batchRef" className={labelClass}>
              Receipt No.
            </label>
            <input
              id="batchRef"
              value={batchRef}
              onChange={(e) => setBatchRef(e.target.value)}
              required
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="reference" className={labelClass}>
              Reference
            </label>
            <input
              id="reference"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              required
              className={inputClass}
            />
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
            <label htmlFor="sellerId" className={labelClass}>
              Received from
            </label>
            <select
              id="sellerId"
              value={sellerId}
              onChange={(e) => handleSellerChange(e.target.value)}
              required
              disabled={!refineryId}
              className={inputClass}
            >
              <option value="">Select a seller…</option>
              {sellers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                  {s.licenseNo ? ` (${s.licenseNo})` : ''}
                </option>
              ))}
            </select>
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
          <div>
            <label htmlFor="receivedTime" className={labelClass}>
              Received time
            </label>
            <input
              id="receivedTime"
              type="time"
              value={receivedTime}
              onChange={(e) => setReceivedTime(e.target.value)}
              required
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="broughtByName" className={labelClass}>
              Person who brought the items
            </label>
            <input
              id="broughtByName"
              value={broughtByName}
              onChange={(e) => setBroughtByName(e.target.value)}
              required
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="witnessName" className={labelClass}>
              Mining Commissioner witnessing receipt
            </label>
            <input
              id="witnessName"
              value={witnessName}
              onChange={(e) => setWitnessName(e.target.value)}
              required
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="refineryRepresentativeName" className={labelClass}>
              Refinery representative
            </label>
            <input
              id="refineryRepresentativeName"
              value={refineryRepresentativeName}
              onChange={(e) => setRefineryRepresentativeName(e.target.value)}
              required
              className={inputClass}
            />
          </div>
        </div>

        <div className="mt-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-navy-900">Items</h2>
            {selectedPermitIds.length > 0 && (
              <span className="rounded-full bg-gold-100 px-2.5 py-0.5 text-xs font-semibold text-gold-700">
                {selectedPermitIds.length} selected
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-ink-muted">
            {!refineryId
              ? 'Select a refinery to see expected shipments.'
              : !sellerId
                ? 'Select who the shipment is received from.'
                : sellerPermits.length === 0
                  ? 'No shipments in transit from this seller.'
                  : 'Select each item included in this receipt and record its witnessed weight.'}
          </p>

          {sellerId && sellerPermits.length > 0 && (
            <>
              {sellerPermits.length > 5 && (
                <input
                  type="search"
                  value={permitSearch}
                  onChange={(e) => setPermitSearch(e.target.value)}
                  placeholder="Filter by permit number or mineral…"
                  className={`${inputClass} mt-3 max-w-xs`}
                />
              )}

              <div className="mt-3 overflow-x-auto rounded-md border border-border">
                <table className="w-full text-left text-sm">
                  <thead className="bg-navy-900 text-white">
                    <tr>
                      <th className="px-3 py-2 font-medium" />
                      <th className="px-3 py-2 font-medium">Permit No.</th>
                      <th className="px-3 py-2 font-medium">Item</th>
                      <th className="px-3 py-2 font-medium">Weight before (kg)</th>
                      <th className="px-3 py-2 font-medium">Witnessed gross (g)</th>
                      <th className="px-3 py-2 font-medium">Witnessed net (g)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredSellerPermits.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-3 py-4 text-center text-ink-muted">
                          No permits match "{permitSearch}".
                        </td>
                      </tr>
                    )}
                    {filteredSellerPermits.map((p) => {
                      const checked = selectedPermitIds.includes(p.id)
                      const item = itemsByPermit[p.id]
                      return (
                        <tr key={p.id} className="odd:bg-surface even:bg-surface-alt">
                          <td className="px-3 py-2">
                            <input type="checkbox" checked={checked} onChange={() => togglePermit(p.id)} />
                          </td>
                          <td className="px-3 py-2 font-semibold text-navy-900">{p.permitNo}</td>
                          <td className="px-3 py-2 text-ink-muted">{p.mineralTypeName}</td>
                          <td className="px-3 py-2 text-ink-muted">{p.netWeightKg}</td>
                          <td className="px-3 py-2">
                            <input
                              type="number"
                              step="0.0001"
                              min="0"
                              disabled={!checked}
                              required={checked}
                              value={item?.witnessedGrossWeightGrams ?? ''}
                              onChange={(e) => updateItem(p.id, { witnessedGrossWeightGrams: e.target.value })}
                              className={inputClass}
                            />
                          </td>
                          <td className="px-3 py-2">
                            <input
                              type="number"
                              step="0.0001"
                              min="0"
                              disabled={!checked}
                              required={checked}
                              value={item?.witnessedNetWeightGrams ?? ''}
                              onChange={(e) => updateItem(p.id, { witnessedNetWeightGrams: e.target.value })}
                              className={inputClass}
                            />
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="bg-surface-alt font-semibold">
                      <td colSpan={4} className="px-3 py-2 text-right text-navy-900">
                        Total witnessed net weight
                      </td>
                      <td colSpan={2} className="px-3 py-2 text-navy-900">
                        {totalNetWeight.toLocaleString()} g
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </>
          )}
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
