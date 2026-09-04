import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '../../../components/ui/Button'
import { PageHeader } from '../../../components/ui/PageHeader'
import { useAuth } from '../../../context/AuthContext'
import {
  createPermit,
  getMineralMarkets,
  getMineralTypes,
  getRefineries,
  getRegions,
  getSellers,
  uploadPermitDocument,
  type MineralMarket,
  type MineralType,
  type PermitDestinationType,
  type PermitDocumentType,
  type Refinery,
  type Region,
  type Seller,
} from '../../../lib/api'

const inputClass =
  'mt-1 w-full rounded-md border border-border bg-surface-alt px-3 py-2 text-sm outline-none focus:border-navy-700'
const labelClass = 'text-sm font-medium text-ink'

const DOCUMENT_TYPE_LABELS: Record<PermitDocumentType, string> = {
  permit: 'Permit',
  receipt: 'Receipt',
  other: 'Other',
}

interface StagedDocument {
  key: number
  file: File
  documentType: PermitDocumentType
  description: string
}

let nextDocKey = 1

export function PermitNew() {
  const { user } = useAuth()
  const hasMarketRole = (user?.roles ?? []).includes('Market Registrar')
  const hasLsmRole = (user?.roles ?? []).includes('LSM Officer')
  const hasRefineryRegistrarRole = (user?.roles ?? []).includes('Refinery Registrar')
  const canRegister = hasMarketRole || hasLsmRole || hasRefineryRegistrarRole
  // A role name alone isn't enough to lock fields by it - it needs its
  // matching scope field too, same "usable role" reasoning as the server.
  // Someone holding more than one of these roles (e.g. LSM Officer +
  // Refinery Registrar) but only fully configured for one of them should
  // still be able to register through whichever one IS configured,
  // rather than getting locked into a blank, disabled field by the other.
  const isMarketRegistrar = hasMarketRole && !!user?.mineralMarketId
  const isLsmOfficer = hasLsmRole && !!user?.lsmSellerId
  const isRefineryRegistrar = hasRefineryRegistrarRole && !!user?.refineryId
  const lockedMarketId = isMarketRegistrar ? (user?.mineralMarketId ?? '') : ''
  const lockedSellerId = isLsmOfficer ? (user?.lsmSellerId ?? '') : ''
  const lockedRefineryId = isRefineryRegistrar ? (user?.refineryId ?? '') : ''

  const [permitNo, setPermitNo] = useState('')
  const [sellerId, setSellerId] = useState(lockedSellerId)
  const [mineralTypeId, setMineralTypeId] = useState('')
  const [netWeightKg, setNetWeightKg] = useState('')
  const [grossWeightKg, setGrossWeightKg] = useState('')
  const [regionId, setRegionId] = useState('')
  const [districtId, setDistrictId] = useState('')
  const [mineralMarketId, setMineralMarketId] = useState(lockedMarketId)
  const [totalValueTzs, setTotalValueTzs] = useState('')
  const [royaltyPaidTzs, setRoyaltyPaidTzs] = useState('')
  const [destinationType, setDestinationType] = useState<PermitDestinationType>('refinery')
  const [refineryId, setRefineryId] = useState(lockedRefineryId)
  const [destinationSellerId, setDestinationSellerId] = useState('')
  const [route, setRoute] = useState('')
  const [validityDays, setValidityDays] = useState('7')
  const [issuedDate, setIssuedDate] = useState(new Date().toISOString().slice(0, 10))
  const [authorizedOfficerName, setAuthorizedOfficerName] = useState('')
  const [packageCount, setPackageCount] = useState('1')
  const [processingWeightBeforeKg, setProcessingWeightBeforeKg] = useState('')
  const [processingWeightAfterKg, setProcessingWeightAfterKg] = useState('')
  const [purchasePeriodFrom, setPurchasePeriodFrom] = useState('')
  const [purchasePeriodTo, setPurchasePeriodTo] = useState('')
  const [hivLevyTzs, setHivLevyTzs] = useState('')
  const [cifPaidTzs, setCifPaidTzs] = useState('')
  const [receiptNo, setReceiptNo] = useState('')
  const [mcSealsNo, setMcSealsNo] = useState('')

  const [stagedDocuments, setStagedDocuments] = useState<StagedDocument[]>([])
  const [pendingFile, setPendingFile] = useState<File | null>(null)
  const [pendingDocumentType, setPendingDocumentType] = useState<PermitDocumentType>('permit')
  const [pendingDescription, setPendingDescription] = useState('')

  const [sellers, setSellers] = useState<Seller[]>([])
  const [refineries, setRefineries] = useState<Refinery[]>([])
  const [regions, setRegions] = useState<Region[]>([])
  const [mineralTypes, setMineralTypes] = useState<MineralType[]>([])
  const [mineralMarkets, setMineralMarkets] = useState<MineralMarket[]>([])
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const navigate = useNavigate()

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
    getMineralMarkets()
      .then((all) => setMineralMarkets(all.filter((m) => m.status === 'active')))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load mineral markets'))
  }, [])

  const selectedRegion = regions.find((r) => r.id === regionId)
  const selectedSeller = sellers.find((s) => s.id === sellerId)

  function addStagedDocument() {
    if (!pendingFile) return
    setStagedDocuments((prev) => [
      ...prev,
      { key: nextDocKey++, file: pendingFile, documentType: pendingDocumentType, description: pendingDescription },
    ])
    setPendingFile(null)
    setPendingDocumentType('permit')
    setPendingDescription('')
  }

  function removeStagedDocument(key: number) {
    setStagedDocuments((prev) => prev.filter((d) => d.key !== key))
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (grossWeightKg && Number(netWeightKg) > Number(grossWeightKg)) {
      setError('Net weight cannot exceed the gross weight.')
      return
    }
    setSubmitting(true)
    try {
      const permit = await createPermit({
        permitNo,
        sellerId,
        mineralTypeId,
        netWeightKg,
        grossWeightKg,
        regionId,
        districtId,
        mineralMarketId,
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
        processingWeightBeforeKg,
        processingWeightAfterKg,
        purchasePeriodFrom,
        purchasePeriodTo,
        hivLevyTzs,
        cifPaidTzs,
        receiptNo,
        mcSealsNo,
      })

      let documentUploadFailed = false
      for (const doc of stagedDocuments) {
        try {
          await uploadPermitDocument(permit.id, doc.file, doc.documentType, doc.description)
        } catch {
          documentUploadFailed = true
        }
      }

      navigate('/processes/permits', {
        replace: true,
        state: {
          createdId: permit.id,
          ...(documentUploadFailed && {
            warning: 'The permit was registered, but one or more documents failed to attach. Add them from the permit list.',
          }),
        },
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to grant permit')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Register Gold & Grant Permit"
        description="Registers gold brought to market and grants the transportation permit moving it on - to a refinery, or to a larger seller."
        action={
          <div className="flex items-center gap-4 text-sm font-semibold text-navy-700">
            <Link to="/mineral-types" className="hover:text-gold-600">
              Manage mineral types
            </Link>
            <Link to="/mineral-markets" className="hover:text-gold-600">
              Manage mineral markets
            </Link>
          </div>
        }
      />

      {!canRegister && (
        <div className="mb-6 rounded-md border border-dashed border-gold-500 bg-gold-100 px-4 py-3 text-sm text-navy-900">
          You don't hold the <strong>Market Registrar</strong>, <strong>Refinery Registrar</strong>, or{' '}
          <strong>LSM Officer</strong> role, so you can review this form but can't register gold or grant a permit.
        </div>
      )}

      <form onSubmit={handleSubmit} className="max-w-4xl rounded-md border border-border bg-surface p-6 shadow-sm">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label htmlFor="permitNo" className={labelClass}>
              Permit no.
            </label>
            <input id="permitNo" value={permitNo} onChange={(e) => setPermitNo(e.target.value)} required className={inputClass} />
          </div>
          <div>
            <label htmlFor="sellerId" className={labelClass}>
              Permit granted to
            </label>
            <select
              id="sellerId"
              value={sellerId}
              onChange={(e) => setSellerId(e.target.value)}
              disabled={isLsmOfficer}
              required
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
            <label htmlFor="holderLicenseNo" className={labelClass}>
              Holder&apos;s license no.
            </label>
            <input
              id="holderLicenseNo"
              value={selectedSeller?.miningDealerLicenseNo ?? ''}
              placeholder={selectedSeller ? undefined : 'Select a seller first'}
              disabled
              readOnly
              className={`${inputClass} cursor-not-allowed text-ink-muted`}
            />
          </div>
          <div>
            <label htmlFor="holderAddress" className={labelClass}>
              Holder&apos;s address / phone
            </label>
            <input
              id="holderAddress"
              value={selectedSeller?.postalAddress || selectedSeller?.phone || ''}
              placeholder={selectedSeller ? undefined : 'Select a seller first'}
              disabled
              readOnly
              className={`${inputClass} cursor-not-allowed text-ink-muted`}
            />
          </div>
          <div>
            <label htmlFor="mineralTypeId" className={labelClass}>
              Mineral type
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
            <label htmlFor="packageCount" className={labelClass}>
              Package count
            </label>
            <input
              id="packageCount"
              type="number"
              min="1"
              step="1"
              value={packageCount}
              onChange={(e) => setPackageCount(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="netWeightKg" className={labelClass}>
              Net weight (kg)
            </label>
            <input
              id="netWeightKg"
              type="number"
              step="0.00001"
              min="0"
              value={netWeightKg}
              onChange={(e) => setNetWeightKg(e.target.value)}
              required
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="grossWeightKg" className={labelClass}>
              Gross weight (kg)
            </label>
            <input
              id="grossWeightKg"
              type="number"
              step="0.00001"
              min="0"
              value={grossWeightKg}
              onChange={(e) => setGrossWeightKg(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="processingWeightBeforeKg" className={labelClass}>
              Processing weight - before (kg)
            </label>
            <input
              id="processingWeightBeforeKg"
              type="number"
              step="0.00001"
              min="0"
              value={processingWeightBeforeKg}
              onChange={(e) => setProcessingWeightBeforeKg(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="processingWeightAfterKg" className={labelClass}>
              Processing weight - after (kg)
            </label>
            <input
              id="processingWeightAfterKg"
              type="number"
              step="0.00001"
              min="0"
              value={processingWeightAfterKg}
              onChange={(e) => setProcessingWeightAfterKg(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="regionId" className={labelClass}>
              Region
            </label>
            <select
              id="regionId"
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
            <label htmlFor="districtId" className={labelClass}>
              District
            </label>
            <select
              id="districtId"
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
          <div>
            <label htmlFor="mineralMarketId" className={labelClass}>
              Registering market
            </label>
            <select
              id="mineralMarketId"
              value={mineralMarketId}
              onChange={(e) => setMineralMarketId(e.target.value)}
              disabled={canRegister}
              className={inputClass}
            >
              <option value="">Select a mineral market…</option>
              {mineralMarkets.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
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
            <label htmlFor="royaltyPaidTzs" className={labelClass}>
              Royalty paid (TZS)
            </label>
            <input
              id="royaltyPaidTzs"
              type="number"
              step="0.01"
              min="0"
              value={royaltyPaidTzs}
              onChange={(e) => setRoyaltyPaidTzs(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="hivLevyTzs" className={labelClass}>
              HIV response levy (TZS)
            </label>
            <input
              id="hivLevyTzs"
              type="number"
              step="0.01"
              min="0"
              value={hivLevyTzs}
              onChange={(e) => setHivLevyTzs(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="cifPaidTzs" className={labelClass}>
              CIF paid (TZS)
            </label>
            <input
              id="cifPaidTzs"
              type="number"
              step="0.01"
              min="0"
              value={cifPaidTzs}
              onChange={(e) => setCifPaidTzs(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="receiptNo" className={labelClass}>
              Receipt no.
            </label>
            <input id="receiptNo" value={receiptNo} onChange={(e) => setReceiptNo(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label htmlFor="mcSealsNo" className={labelClass}>
              MC seals no.
            </label>
            <input id="mcSealsNo" value={mcSealsNo} onChange={(e) => setMcSealsNo(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label htmlFor="destinationType" className={labelClass}>
              Move to
            </label>
            <select
              id="destinationType"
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
              <label htmlFor="refineryId" className={labelClass}>
                Destination refinery
              </label>
              <select
                id="refineryId"
                value={refineryId}
                onChange={(e) => setRefineryId(e.target.value)}
                disabled={isRefineryRegistrar}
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
          ) : (
            <div>
              <label htmlFor="destinationSellerId" className={labelClass}>
                Destination seller
              </label>
              <select
                id="destinationSellerId"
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
            <label htmlFor="route" className={labelClass}>
              Route
            </label>
            <input id="route" value={route} onChange={(e) => setRoute(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label htmlFor="validityDays" className={labelClass}>
              Validity (days)
            </label>
            <input
              id="validityDays"
              type="number"
              min="1"
              value={validityDays}
              onChange={(e) => setValidityDays(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="issuedDate" className={labelClass}>
              Issued date
            </label>
            <input
              id="issuedDate"
              type="date"
              value={issuedDate}
              onChange={(e) => setIssuedDate(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="purchasePeriodFrom" className={labelClass}>
              Purchase period - from
            </label>
            <input
              id="purchasePeriodFrom"
              type="date"
              value={purchasePeriodFrom}
              onChange={(e) => setPurchasePeriodFrom(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="purchasePeriodTo" className={labelClass}>
              Purchase period - to
            </label>
            <input
              id="purchasePeriodTo"
              type="date"
              value={purchasePeriodTo}
              onChange={(e) => setPurchasePeriodTo(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="authorizedOfficerName" className={labelClass}>
              Authorized officer
            </label>
            <input
              id="authorizedOfficerName"
              value={authorizedOfficerName}
              onChange={(e) => setAuthorizedOfficerName(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>

        <div className="mt-6 border-t border-border pt-5">
          <h2 className="mb-1 text-sm font-semibold uppercase tracking-wide text-ink-muted">Attach documents</h2>
          <p className="mb-3 text-xs text-ink-muted">
            Attach scanned copies (assay certificates, ID, licenses, etc.). You can add more than one.
          </p>

          {stagedDocuments.length > 0 && (
            <ul className="mb-4 flex flex-col gap-2">
              {stagedDocuments.map((doc) => (
                <li
                  key={doc.key}
                  className="flex items-center justify-between rounded-md border border-border bg-surface-alt px-3 py-2 text-sm"
                >
                  <div>
                    <p className="font-medium text-navy-900">
                      {doc.file.name}{' '}
                      <span className="rounded-full bg-navy-100 px-2 py-0.5 text-xs font-semibold text-navy-700">
                        {DOCUMENT_TYPE_LABELS[doc.documentType]}
                      </span>
                    </p>
                    {doc.description && <p className="text-ink-muted">{doc.description}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() => removeStagedDocument(doc.key)}
                    className="font-semibold text-navy-700 hover:text-gold-600"
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label className={labelClass}>Document type</label>
              <select
                value={pendingDocumentType}
                onChange={(e) => setPendingDocumentType(e.target.value as PermitDocumentType)}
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
                value={pendingDescription}
                onChange={(e) => setPendingDescription(e.target.value)}
                placeholder="e.g. Assay certificate"
                className={inputClass}
              />
            </div>
            <div className="flex-1">
              <label className={labelClass}>File</label>
              <input type="file" onChange={(e) => setPendingFile(e.target.files?.[0] ?? null)} className={inputClass} />
            </div>
            <Button type="button" variant="ghost" onClick={addStagedDocument} disabled={!pendingFile}>
              + Add document
            </Button>
          </div>
        </div>

        {error && (
          <p role="alert" className="mt-5 text-sm font-medium text-red-600">
            {error}
          </p>
        )}

        <Button type="submit" disabled={submitting || !canRegister} className="mt-6">
          {submitting ? 'Registering…' : 'Register gold & grant permit'}
        </Button>
      </form>
    </>
  )
}
