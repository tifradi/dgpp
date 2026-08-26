import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../../components/ui/Button'
import { PageHeader } from '../../../components/ui/PageHeader'
import {
  createPermit,
  getRefineries,
  getRegions,
  getSellers,
  type PermitDestinationType,
  type Refinery,
  type Region,
  type Seller,
} from '../../../lib/api'

const inputClass =
  'mt-1 w-full rounded-md border border-border bg-surface-alt px-3 py-2 text-sm outline-none focus:border-navy-700'
const labelClass = 'text-sm font-medium text-ink'

export function PermitNew() {
  const [permitNo, setPermitNo] = useState('')
  const [sellerId, setSellerId] = useState('')
  const [holderName, setHolderName] = useState('')
  const [mineralType, setMineralType] = useState('Gold')
  const [netWeightKg, setNetWeightKg] = useState('')
  const [grossWeightKg, setGrossWeightKg] = useState('')
  const [producedAt, setProducedAt] = useState('')
  const [regionId, setRegionId] = useState('')
  const [districtId, setDistrictId] = useState('')
  const [mineralMarket, setMineralMarket] = useState('')
  const [totalValueTzs, setTotalValueTzs] = useState('')
  const [royaltyPaidTzs, setRoyaltyPaidTzs] = useState('')
  const [destinationType, setDestinationType] = useState<PermitDestinationType>('refinery')
  const [refineryId, setRefineryId] = useState('')
  const [destinationSellerId, setDestinationSellerId] = useState('')
  const [route, setRoute] = useState('')
  const [validityDays, setValidityDays] = useState('7')
  const [issuedDate, setIssuedDate] = useState(new Date().toISOString().slice(0, 10))
  const [authorizedOfficerName, setAuthorizedOfficerName] = useState('')

  const [sellers, setSellers] = useState<Seller[]>([])
  const [refineries, setRefineries] = useState<Refinery[]>([])
  const [regions, setRegions] = useState<Region[]>([])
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
  }, [])

  const selectedRegion = regions.find((r) => r.id === regionId)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      const permit = await createPermit({
        permitNo,
        sellerId,
        holderName,
        mineralType,
        netWeightKg,
        grossWeightKg,
        producedAt,
        regionId,
        districtId,
        mineralMarket,
        totalValueTzs,
        royaltyPaidTzs,
        destinationType,
        refineryId,
        destinationSellerId,
        route,
        validityDays,
        issuedDate,
        authorizedOfficerName,
      })
      navigate('/processes/permits', { replace: true, state: { createdId: permit.id } })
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
      />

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
              Seller (registering this gold)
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
            <label htmlFor="holderName" className={labelClass}>
              Permit granted to
            </label>
            <input
              id="holderName"
              value={holderName}
              onChange={(e) => setHolderName(e.target.value)}
              required
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="mineralType" className={labelClass}>
              Mineral type
            </label>
            <input id="mineralType" value={mineralType} onChange={(e) => setMineralType(e.target.value)} className={inputClass} />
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
            <label htmlFor="producedAt" className={labelClass}>
              Produced at (license code)
            </label>
            <input id="producedAt" value={producedAt} onChange={(e) => setProducedAt(e.target.value)} className={inputClass} />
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
            <label htmlFor="mineralMarket" className={labelClass}>
              Purchased at (mineral market)
            </label>
            <input
              id="mineralMarket"
              value={mineralMarket}
              onChange={(e) => setMineralMarket(e.target.value)}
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

        {error && (
          <p role="alert" className="mt-5 text-sm font-medium text-red-600">
            {error}
          </p>
        )}

        <Button type="submit" disabled={submitting} className="mt-6">
          {submitting ? 'Registering…' : 'Register gold & grant permit'}
        </Button>
      </form>
    </>
  )
}
