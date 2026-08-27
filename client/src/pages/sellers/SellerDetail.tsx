import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { PageHeader } from '../../components/ui/PageHeader'
import {
  activateSeller,
  deactivateSeller,
  getSeller,
  getTransportationPermits,
  receivePermit,
  type Seller,
  type TransportationPermit,
} from '../../lib/api'

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">{label}</p>
      <p className="mt-0.5 text-sm text-ink">{value || '—'}</p>
    </div>
  )
}

export function SellerDetail() {
  const { id } = useParams<{ id: string }>()
  const [seller, setSeller] = useState<Seller | null>(null)
  const [incoming, setIncoming] = useState<TransportationPermit[]>([])
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [receivingId, setReceivingId] = useState<string | null>(null)

  function load() {
    if (!id) return
    getSeller(id)
      .then(setSeller)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load seller'))
    getTransportationPermits({ destinationSellerId: id, status: 'in_transit' })
      .then(setIncoming)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load incoming shipments'))
  }

  useEffect(load, [id])

  async function handleReceive(permitId: string) {
    setReceivingId(permitId)
    setError(null)
    try {
      await receivePermit(permitId)
      setIncoming((prev) => prev.filter((p) => p.id !== permitId))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to mark permit as received')
    } finally {
      setReceivingId(null)
    }
  }

  async function toggleStatus() {
    if (!id || !seller) return
    setSubmitting(true)
    setError(null)
    try {
      const updated = seller.status === 'active' ? await deactivateSeller(id) : await activateSeller(id)
      setSeller(updated)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update seller status')
    } finally {
      setSubmitting(false)
    }
  }

  if (!seller) {
    return (
      <>
        <PageHeader title="Gold Seller" action={<Link to="/sellers">&larr; All sellers</Link>} />
        {error && <p className="text-sm font-medium text-red-600">{error}</p>}
      </>
    )
  }

  return (
    <>
      <PageHeader
        title={seller.name}
        description={
          seller.status === 'active' ? 'Active licensed seller.' : 'Deactivated - hidden from active pick lists.'
        }
        action={
          <div className="flex items-center gap-3">
            <Link to="/sellers" className="text-sm font-semibold text-navy-700 hover:text-gold-600">
              &larr; All sellers
            </Link>
            <Link to={`/creditors/${seller.id}`} className="text-sm font-semibold text-navy-700 hover:text-gold-600">
              Creditor statement →
            </Link>
            <Link to={`/sellers/${seller.id}/edit`}>
              <Button variant="secondary">Edit</Button>
            </Link>
            <Button variant="ghost" disabled={submitting} onClick={toggleStatus}>
              {seller.status === 'active' ? 'Deactivate' : 'Activate'}
            </Button>
          </div>
        }
      />

      {error && <p className="mb-4 text-sm font-medium text-red-600">{error}</p>}

      <div className="max-w-3xl rounded-md border border-border bg-surface p-6 shadow-sm">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field label="Seller type" value={seller.sellerType} />
          <Field label="Mining/dealer license no." value={seller.miningDealerLicenseNo} />
          <Field label="TIN/VRN no." value={seller.tinVrnNo} />
          <Field
            label="Region / District"
            value={
              seller.districtName ? `${seller.districtName}, ${seller.regionName}` : (seller.regionName ?? '')
            }
          />
          <Field label="Postal address" value={seller.postalAddress ?? ''} />
          <Field label="Telephone no." value={seller.phone ?? ''} />
          <Field label="Email address" value={seller.email ?? ''} />
        </div>

        <div className="mt-8">
          <h2 className="text-sm font-semibold text-navy-900">Bank accounts</h2>
          <div className="mt-3 flex flex-col gap-3">
            {seller.bankAccounts.map((a) => (
              <div key={a.id} className="rounded-md border border-border bg-surface-alt p-4 text-sm">
                <div className="flex items-center justify-between">
                  <p className="font-semibold text-navy-900">
                    {a.bankName} &middot; {a.branchName}
                  </p>
                  {a.isPrimary && (
                    <span className="rounded-full bg-gold-100 px-2 py-0.5 text-xs font-semibold text-gold-600">
                      Primary
                    </span>
                  )}
                </div>
                <p className="mt-1 text-ink-muted">
                  {a.accountNo} &middot; {a.accountHolderName}
                </p>
              </div>
            ))}
            {seller.bankAccounts.length === 0 && (
              <p className="text-sm text-ink-muted">No bank accounts on file.</p>
            )}
          </div>
        </div>
      </div>

      {incoming.length > 0 && (
        <div className="mt-6 max-w-3xl rounded-md border border-border bg-surface p-6 shadow-sm">
          <h2 className="text-sm font-semibold text-navy-900">Incoming shipments (in transit)</h2>
          <p className="mt-1 text-xs text-ink-muted">Gold registered by other sellers, moving to this seller.</p>
          <div className="mt-3 flex flex-col gap-3">
            {incoming.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between rounded-md border border-border bg-surface-alt p-4 text-sm"
              >
                <div>
                  <p className="font-semibold text-navy-900">{p.permitNo}</p>
                  <p className="text-ink-muted">
                    From {p.sellerName} &middot; {p.holderName} &middot; {p.netWeightKg} kg
                  </p>
                </div>
                <Button variant="ghost" disabled={receivingId === p.id} onClick={() => handleReceive(p.id)}>
                  {receivingId === p.id ? 'Marking…' : 'Mark as received'}
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  )
}
