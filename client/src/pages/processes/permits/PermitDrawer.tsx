import { useEffect, useState, type FormEvent } from 'react'
import { Button } from '../../../components/ui/Button'
import { Drawer } from '../../../components/ui/Drawer'
import { useAuth } from '../../../context/AuthContext'
import {
  getMineralTypes,
  getPermitDocuments,
  getRefineries,
  getRegions,
  getSellers,
  getTransportationPermit,
  updateTransportationPermit,
  uploadPermitDocument,
  type MineralType,
  type PermitDestinationType,
  type PermitDocument,
  type PermitDocumentType,
  type Refinery,
  type Region,
  type Seller,
  type TransportationPermit,
} from '../../../lib/api'
import { PermitDocumentViewer } from './PermitDocumentViewer'

const inputClass =
  'mt-1 w-full rounded-md border border-border bg-surface-alt px-3 py-2 text-sm outline-none focus:border-navy-700'
const labelClass = 'text-sm font-medium text-ink'

function formatTzs(amount: number | null): string {
  if (amount === null) return '—'
  return `TZS ${new Intl.NumberFormat('en-TZ', { maximumFractionDigits: 0 }).format(amount)}`
}

const DOCUMENT_TYPE_LABELS: Record<PermitDocumentType, string> = {
  permit: 'Permit',
  receipt: 'Receipt',
  other: 'Other',
}

function DocumentsSection({ permitId }: { permitId: string }) {
  const [documents, setDocuments] = useState<PermitDocument[]>([])
  const [error, setError] = useState<string | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const [documentType, setDocumentType] = useState<PermitDocumentType>('permit')
  const [description, setDescription] = useState('')
  const [uploading, setUploading] = useState(false)
  const [viewing, setViewing] = useState<PermitDocument | null>(null)

  function load() {
    getPermitDocuments(permitId)
      .then(setDocuments)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load documents'))
  }

  useEffect(load, [permitId])

  async function handleUpload(e: FormEvent) {
    e.preventDefault()
    if (!file) return
    setError(null)
    setUploading(true)
    try {
      await uploadPermitDocument(permitId, file, documentType, description)
      setFile(null)
      setDescription('')
      load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload document')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="mt-6 border-t border-border pt-5">
      <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink-muted">Attach documents</h3>

      {documents.length === 0 ? (
        <p className="mb-4 text-sm text-ink-muted">No documents attached yet.</p>
      ) : (
        <ul className="mb-4 flex flex-col gap-2">
          {documents.map((doc) => (
            <li
              key={doc.id}
              className="flex items-center justify-between rounded-md border border-border bg-surface-alt px-3 py-2 text-sm"
            >
              <div>
                <p className="font-medium text-navy-900">
                  {doc.fileName}{' '}
                  <span className="rounded-full bg-navy-100 px-2 py-0.5 text-xs font-semibold text-navy-700">
                    {DOCUMENT_TYPE_LABELS[doc.documentType]}
                  </span>
                </p>
                {doc.description && <p className="text-ink-muted">{doc.description}</p>}
              </div>
              <button type="button" onClick={() => setViewing(doc)} className="font-semibold text-navy-700 hover:text-gold-600">
                View
              </button>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={handleUpload} className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <label className={labelClass}>Document type</label>
          <select
            value={documentType}
            onChange={(e) => setDocumentType(e.target.value as PermitDocumentType)}
            className={inputClass}
          >
            <option value="permit">Permit</option>
            <option value="receipt">Receipt</option>
            <option value="other">Other</option>
          </select>
        </div>
        <div className="flex-1">
          <label className={labelClass}>Description</label>
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="e.g. Assay certificate"
            className={inputClass}
          />
        </div>
        <div className="flex-1">
          <label className={labelClass}>File</label>
          <input type="file" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className={inputClass} />
        </div>
        <Button type="submit" disabled={uploading || !file}>
          {uploading ? 'Uploading…' : 'Attach'}
        </Button>
      </form>

      {error && <p className="mt-3 text-sm font-medium text-red-600">{error}</p>}

      <PermitDocumentViewer permitId={permitId} document={viewing} onClose={() => setViewing(null)} />
    </div>
  )
}

function DetailView({ permit, canEdit, onEdit }: { permit: TransportationPermit; canEdit: boolean; onEdit: () => void }) {
  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <div>
          <p className="text-lg font-semibold text-navy-900">{permit.permitNo}</p>
          <span
            className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${
              permit.status === 'in_transit' ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'
            }`}
          >
            {permit.status === 'in_transit' ? 'In Transit' : 'Received'}
          </span>
        </div>
        {canEdit && <Button onClick={onEdit}>Edit</Button>}
      </div>

      {!canEdit && permit.status === 'in_transit' && (
        <p className="mb-4 rounded-md border border-dashed border-gold-500 bg-gold-100 px-4 py-3 text-sm text-navy-900">
          You don't hold the registering role (<strong>Market Registrar</strong>, <strong>LSM Officer</strong>, or{' '}
          <strong>Refinery Registrar</strong>) for this permit, so it's view-only here.
        </p>
      )}
      {permit.status !== 'in_transit' && (
        <p className="mb-4 rounded-md border border-dashed border-border bg-surface-alt px-4 py-3 text-sm text-ink-muted">
          This permit has been received, so it can no longer be edited.
        </p>
      )}

      <dl className="grid grid-cols-2 gap-y-3 text-sm">
        <dt className="text-ink-muted">Seller / granted to</dt>
        <dd className="text-right font-medium text-navy-900">{permit.sellerName}</dd>
        <dt className="text-ink-muted">Holder's license no.</dt>
        <dd className="text-right font-medium text-navy-900">{permit.holderLicenseNo || '—'}</dd>
        <dt className="text-ink-muted">Mineral type</dt>
        <dd className="text-right font-medium text-navy-900">{permit.mineralTypeName}</dd>
        <dt className="text-ink-muted">Package count</dt>
        <dd className="text-right font-medium text-navy-900">{permit.packageCount ?? '—'}</dd>
        <dt className="text-ink-muted">Net weight</dt>
        <dd className="text-right font-medium text-navy-900">{permit.netWeightKg} kg</dd>
        <dt className="text-ink-muted">Gross weight</dt>
        <dd className="text-right font-medium text-navy-900">{permit.grossWeightKg ?? '—'} kg</dd>
        <dt className="text-ink-muted">Region / District</dt>
        <dd className="text-right font-medium text-navy-900">
          {permit.districtName ? `${permit.districtName}, ${permit.regionName}` : (permit.regionName ?? '—')}
        </dd>
        <dt className="text-ink-muted">Registering market</dt>
        <dd className="text-right font-medium text-navy-900">{permit.mineralMarketName ?? '—'}</dd>
        <dt className="text-ink-muted">Total value</dt>
        <dd className="text-right font-medium text-navy-900">{formatTzs(permit.totalValueTzs)}</dd>
        <dt className="text-ink-muted">Royalty paid</dt>
        <dd className="text-right font-medium text-navy-900">{formatTzs(permit.royaltyPaidTzs)}</dd>
        <dt className="text-ink-muted">HIV response levy</dt>
        <dd className="text-right font-medium text-navy-900">{formatTzs(permit.hivLevyTzs)}</dd>
        <dt className="text-ink-muted">CIF paid</dt>
        <dd className="text-right font-medium text-navy-900">{formatTzs(permit.cifPaidTzs)}</dd>
        <dt className="text-ink-muted">Receipt no.</dt>
        <dd className="text-right font-medium text-navy-900">{permit.receiptNo ?? '—'}</dd>
        <dt className="text-ink-muted">MC seals no.</dt>
        <dd className="text-right font-medium text-navy-900">{permit.mcSealsNo ?? '—'}</dd>
        <dt className="text-ink-muted">Moving to</dt>
        <dd className="text-right font-medium text-navy-900">
          {permit.destinationName} ({permit.destinationType === 'refinery' ? 'refinery' : 'seller'})
        </dd>
        <dt className="text-ink-muted">Route</dt>
        <dd className="text-right font-medium text-navy-900">{permit.route ?? '—'}</dd>
        <dt className="text-ink-muted">Validity</dt>
        <dd className="text-right font-medium text-navy-900">{permit.validityDays ? `${permit.validityDays} days` : '—'}</dd>
        <dt className="text-ink-muted">Issued date</dt>
        <dd className="text-right font-medium text-navy-900">{permit.issuedDate ?? '—'}</dd>
        <dt className="text-ink-muted">Purchase period</dt>
        <dd className="text-right font-medium text-navy-900">
          {permit.purchasePeriodFrom ? `${permit.purchasePeriodFrom} to ${permit.purchasePeriodTo ?? '—'}` : '—'}
        </dd>
        <dt className="text-ink-muted">Authorized officer</dt>
        <dd className="text-right font-medium text-navy-900">{permit.authorizedOfficerName ?? '—'}</dd>
      </dl>

      <DocumentsSection permitId={permit.id} />
    </div>
  )
}

function EditForm({
  permit,
  onSaved,
  onCancel,
}: {
  permit: TransportationPermit
  onSaved: (updated: TransportationPermit) => void
  onCancel: () => void
}) {
  const { user } = useAuth()
  // Same "usable role" reasoning as canEditAsLsmOfficer/canEditAsRefineryRegistrar
  // below: a role name alone shouldn't lock a field unless it's actually
  // configured, or someone holding both LSM Officer and Refinery Registrar
  // (say) but only fully set up for one of them would get locked out of
  // editing the fields that role should leave free.
  const isLsmOfficer = (user?.roles ?? []).includes('LSM Officer') && !!user?.lsmSellerId
  const isRefineryRegistrar = (user?.roles ?? []).includes('Refinery Registrar') && !!user?.refineryId

  const [permitNo, setPermitNo] = useState(permit.permitNo)
  const [sellerId, setSellerId] = useState(permit.sellerId)
  const [mineralTypeId, setMineralTypeId] = useState(permit.mineralTypeId)
  const [netWeightKg, setNetWeightKg] = useState(String(permit.netWeightKg))
  const [grossWeightKg, setGrossWeightKg] = useState(permit.grossWeightKg !== null ? String(permit.grossWeightKg) : '')
  const [regionId, setRegionId] = useState(permit.regionId ?? '')
  const [districtId, setDistrictId] = useState(permit.districtId ?? '')
  const [totalValueTzs, setTotalValueTzs] = useState(permit.totalValueTzs !== null ? String(permit.totalValueTzs) : '')
  const [royaltyPaidTzs, setRoyaltyPaidTzs] = useState(permit.royaltyPaidTzs !== null ? String(permit.royaltyPaidTzs) : '')
  const [destinationType, setDestinationType] = useState<PermitDestinationType>(permit.destinationType)
  const [refineryId, setRefineryId] = useState(permit.refineryId ?? '')
  const [destinationSellerId, setDestinationSellerId] = useState(permit.destinationSellerId ?? '')
  const [route, setRoute] = useState(permit.route ?? '')
  const [validityDays, setValidityDays] = useState(permit.validityDays !== null ? String(permit.validityDays) : '')
  const [issuedDate, setIssuedDate] = useState(permit.issuedDate ?? '')
  const [authorizedOfficerName, setAuthorizedOfficerName] = useState(permit.authorizedOfficerName ?? '')
  const [packageCount, setPackageCount] = useState(permit.packageCount !== null ? String(permit.packageCount) : '')
  const [purchasePeriodFrom, setPurchasePeriodFrom] = useState(permit.purchasePeriodFrom ?? '')
  const [purchasePeriodTo, setPurchasePeriodTo] = useState(permit.purchasePeriodTo ?? '')
  const [hivLevyTzs, setHivLevyTzs] = useState(permit.hivLevyTzs !== null ? String(permit.hivLevyTzs) : '')
  const [cifPaidTzs, setCifPaidTzs] = useState(permit.cifPaidTzs !== null ? String(permit.cifPaidTzs) : '')
  const [receiptNo, setReceiptNo] = useState(permit.receiptNo ?? '')
  const [mcSealsNo, setMcSealsNo] = useState(permit.mcSealsNo ?? '')

  const [sellers, setSellers] = useState<Seller[]>([])
  const [refineries, setRefineries] = useState<Refinery[]>([])
  const [regions, setRegions] = useState<Region[]>([])
  const [mineralTypes, setMineralTypes] = useState<MineralType[]>([])
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    getSellers()
      .then((all) => setSellers(all.filter((s) => s.status === 'active')))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load sellers'))
    getRefineries()
      .then(setRefineries)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load refineries'))
    getRegions()
      .then(setRegions)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load regions'))
    getMineralTypes()
      .then((all) => setMineralTypes(all.filter((t) => t.status === 'active')))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load mineral types'))
  }, [])

  const selectedRegion = regions.find((r) => r.id === regionId)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (grossWeightKg && Number(netWeightKg) > Number(grossWeightKg)) {
      setError('Net weight cannot exceed the gross weight.')
      return
    }
    setSubmitting(true)
    try {
      const updated = await updateTransportationPermit(permit.id, {
        permitNo,
        sellerId,
        mineralTypeId,
        netWeightKg,
        grossWeightKg,
        regionId,
        districtId,
        mineralMarketId: permit.mineralMarketId ?? '',
        totalValueTzs,
        royaltyPaidTzs,
        destinationType,
        refineryId,
        destinationSellerId,
        route,
        validityDays,
        issuedDate,
        authorizedOfficerName,
        packageCount,
        processingWeightBeforeKg: permit.processingWeightBeforeKg !== null ? String(permit.processingWeightBeforeKg) : '',
        processingWeightAfterKg: permit.processingWeightAfterKg !== null ? String(permit.processingWeightAfterKg) : '',
        purchasePeriodFrom,
        purchasePeriodTo,
        hivLevyTzs,
        cifPaidTzs,
        receiptNo,
        mcSealsNo,
      })
      onSaved(updated)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update permit')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div>
        <label className={labelClass}>Permit no.</label>
        <input value={permitNo} onChange={(e) => setPermitNo(e.target.value)} required className={inputClass} />
      </div>
      <div>
        <label className={labelClass}>Permit granted to</label>
        <select
          value={sellerId}
          onChange={(e) => setSellerId(e.target.value)}
          required
          disabled={isLsmOfficer}
          className={inputClass}
        >
          <option value="">Select a seller…</option>
          {sellers.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className={labelClass}>Mineral type</label>
        <select value={mineralTypeId} onChange={(e) => setMineralTypeId(e.target.value)} required className={inputClass}>
          <option value="">Select a mineral type…</option>
          {mineralTypes.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className={labelClass}>Package count</label>
          <input
            type="number"
            min="1"
            step="1"
            value={packageCount}
            onChange={(e) => setPackageCount(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>Net weight (kg)</label>
          <input
            type="number"
            step="0.00001"
            min="0"
            value={netWeightKg}
            onChange={(e) => setNetWeightKg(e.target.value)}
            required
            className={inputClass}
          />
        </div>
      </div>
      <div>
        <label className={labelClass}>Gross weight (kg)</label>
        <input
          type="number"
          step="0.00001"
          min="0"
          value={grossWeightKg}
          onChange={(e) => setGrossWeightKg(e.target.value)}
          className={inputClass}
        />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className={labelClass}>Region</label>
          <select
            value={regionId}
            onChange={(e) => {
              setRegionId(e.target.value)
              setDistrictId('')
            }}
            className={inputClass}
          >
            <option value="">Select a region…</option>
            {regions.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelClass}>District</label>
          <select
            value={districtId}
            onChange={(e) => setDistrictId(e.target.value)}
            disabled={!selectedRegion}
            className={inputClass}
          >
            <option value="">{selectedRegion ? 'Select a district…' : 'Select a region first'}</option>
            {selectedRegion?.districts.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className={labelClass}>Total value (TZS)</label>
          <input
            type="number"
            step="0.01"
            min="0"
            value={totalValueTzs}
            onChange={(e) => setTotalValueTzs(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>Royalty paid (TZS)</label>
          <input
            type="number"
            step="0.01"
            min="0"
            value={royaltyPaidTzs}
            onChange={(e) => setRoyaltyPaidTzs(e.target.value)}
            className={inputClass}
          />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className={labelClass}>HIV response levy (TZS)</label>
          <input
            type="number"
            step="0.01"
            min="0"
            value={hivLevyTzs}
            onChange={(e) => setHivLevyTzs(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>CIF paid (TZS)</label>
          <input
            type="number"
            step="0.01"
            min="0"
            value={cifPaidTzs}
            onChange={(e) => setCifPaidTzs(e.target.value)}
            className={inputClass}
          />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className={labelClass}>Receipt no.</label>
          <input value={receiptNo} onChange={(e) => setReceiptNo(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>MC seals no.</label>
          <input value={mcSealsNo} onChange={(e) => setMcSealsNo(e.target.value)} className={inputClass} />
        </div>
      </div>
      <div>
        <label className={labelClass}>Move to</label>
        <select
          value={destinationType}
          onChange={(e) => {
            setDestinationType(e.target.value as PermitDestinationType)
            setRefineryId('')
            setDestinationSellerId('')
          }}
          disabled={isRefineryRegistrar}
          className={inputClass}
        >
          <option value="refinery">Refinery</option>
          <option value="seller">Another (larger) seller</option>
        </select>
      </div>
      {destinationType === 'refinery' ? (
        <div>
          <label className={labelClass}>Destination refinery</label>
          <select
            value={refineryId}
            onChange={(e) => setRefineryId(e.target.value)}
            required
            disabled={isRefineryRegistrar}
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
      ) : (
        <div>
          <label className={labelClass}>Destination seller</label>
          <select
            value={destinationSellerId}
            onChange={(e) => setDestinationSellerId(e.target.value)}
            required
            className={inputClass}
          >
            <option value="">Select a seller…</option>
            {sellers
              .filter((s) => s.id !== sellerId)
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
          </select>
        </div>
      )}
      <div>
        <label className={labelClass}>Route</label>
        <input value={route} onChange={(e) => setRoute(e.target.value)} className={inputClass} />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className={labelClass}>Validity (days)</label>
          <input
            type="number"
            min="1"
            value={validityDays}
            onChange={(e) => setValidityDays(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>Issued date</label>
          <input type="date" value={issuedDate} onChange={(e) => setIssuedDate(e.target.value)} className={inputClass} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className={labelClass}>Purchase period - from</label>
          <input
            type="date"
            value={purchasePeriodFrom}
            onChange={(e) => setPurchasePeriodFrom(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>Purchase period - to</label>
          <input
            type="date"
            value={purchasePeriodTo}
            onChange={(e) => setPurchasePeriodTo(e.target.value)}
            className={inputClass}
          />
        </div>
      </div>
      <div>
        <label className={labelClass}>Authorized officer</label>
        <input
          value={authorizedOfficerName}
          onChange={(e) => setAuthorizedOfficerName(e.target.value)}
          className={inputClass}
        />
      </div>

      {error && <p className="text-sm font-medium text-red-600">{error}</p>}

      <div className="flex gap-3">
        <Button type="submit" disabled={submitting}>
          {submitting ? 'Saving…' : 'Save changes'}
        </Button>
        <button type="button" onClick={onCancel} className="text-sm font-semibold text-ink-muted">
          Cancel
        </button>
      </div>
    </form>
  )
}

export function PermitDrawer({
  permitId,
  onClose,
  onSaved,
}: {
  permitId: string | null
  onClose: () => void
  onSaved: () => void
}) {
  const { user } = useAuth()
  const [permit, setPermit] = useState<TransportationPermit | null>(null)
  const [editing, setEditing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!permitId) {
      setPermit(null)
      return
    }
    setEditing(false)
    setError(null)
    getTransportationPermit(permitId)
      .then(setPermit)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load permit'))
  }, [permitId])

  const roles = user?.roles ?? []
  const canEditAsMarketRegistrar =
    roles.includes('Market Registrar') && !!user?.mineralMarketId && user.mineralMarketId === permit?.mineralMarketId
  const canEditAsLsmOfficer = roles.includes('LSM Officer') && !!user?.lsmSellerId && user.lsmSellerId === permit?.sellerId
  const canEditAsRefineryRegistrar =
    roles.includes('Refinery Registrar') && !!user?.refineryId && user.refineryId === permit?.refineryId
  const canEdit =
    !!permit &&
    permit.status === 'in_transit' &&
    (canEditAsMarketRegistrar || canEditAsLsmOfficer || canEditAsRefineryRegistrar)

  return (
    <Drawer open={permitId !== null} onClose={onClose} title={permit ? permit.permitNo : 'Permit'}>
      {error && <p className="mb-4 text-sm font-medium text-red-600">{error}</p>}
      {!permit && !error && <p className="text-sm text-ink-muted">Loading…</p>}
      {permit &&
        (editing ? (
          <EditForm
            permit={permit}
            onCancel={() => setEditing(false)}
            onSaved={(updated) => {
              setPermit(updated)
              setEditing(false)
              onSaved()
            }}
          />
        ) : (
          <DetailView permit={permit} canEdit={canEdit} onEdit={() => setEditing(true)} />
        ))}
    </Drawer>
  )
}
