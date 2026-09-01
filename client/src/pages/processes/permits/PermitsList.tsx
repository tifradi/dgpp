import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Button } from '../../../components/ui/Button'
import { PageHeader } from '../../../components/ui/PageHeader'
import { SearchInput } from '../../../components/ui/SearchInput'
import { getTransportationPermits, type TransportationPermit } from '../../../lib/api'
import { matchesSearch } from '../../../lib/search'
import { PermitDrawer } from './PermitDrawer'

const STATUS_LABELS: Record<TransportationPermit['status'], string> = {
  in_transit: 'In Transit',
  received: 'Received',
}

export function PermitsList() {
  const location = useLocation()
  const [permits, setPermits] = useState<TransportationPermit[]>([])
  const [search, setSearch] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [openPermitId, setOpenPermitId] = useState<string | null>(null)
  const [warning] = useState<string | null>(() => (location.state as { warning?: string } | null)?.warning ?? null)

  const filteredPermits = useMemo(
    () =>
      permits.filter((p) =>
        matchesSearch(search, p.permitNo, p.sellerName, p.holderName, p.holderLicenseNo, p.destinationName),
      ),
    [permits, search],
  )

  function load() {
    getTransportationPermits()
      .then(setPermits)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load permits'))
  }

  useEffect(load, [])

  return (
    <>
      <PageHeader
        title="Gold Registration"
        description="Registered gold production, traced from registration through to wherever it moves next."
        action={
          <Link to="/processes/permits/new">
            <Button>Register gold & grant permit</Button>
          </Link>
        }
      />

      {warning && (
        <p className="mb-4 rounded-md border border-dashed border-gold-500 bg-gold-100 px-4 py-3 text-sm text-navy-900">
          {warning}
        </p>
      )}
      {error && <p className="mb-4 text-sm font-medium text-red-600">{error}</p>}

      <div className="mb-4">
        <SearchInput value={search} onChange={setSearch} placeholder="Search by permit no., seller, or license no.…" />
      </div>

      <div className="overflow-x-auto rounded-md border border-border bg-surface shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-navy-900 text-white">
            <tr>
              <th className="px-4 py-3 font-medium">Permit No.</th>
              <th className="px-4 py-3 font-medium">Seller</th>
              <th className="px-4 py-3 font-medium">Holder</th>
              <th className="px-4 py-3 font-medium">Net weight</th>
              <th className="px-4 py-3 font-medium">Moving to</th>
              <th className="px-4 py-3 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {filteredPermits.map((p, i) => (
              <tr
                key={p.id}
                onClick={() => setOpenPermitId(p.id)}
                className={`cursor-pointer hover:bg-gold-100 ${i % 2 === 0 ? 'bg-surface' : 'bg-surface-alt'}`}
              >
                <td className="px-4 py-3 font-semibold text-navy-900">{p.permitNo}</td>
                <td className="px-4 py-3 text-ink-muted">{p.sellerName}</td>
                <td className="px-4 py-3 text-ink-muted">{p.holderName}</td>
                <td className="px-4 py-3 text-ink-muted">{p.netWeightKg} kg</td>
                <td className="px-4 py-3 text-ink-muted">
                  {p.destinationName}
                  <span className="ml-1 text-xs text-ink-muted">
                    ({p.destinationType === 'refinery' ? 'refinery' : 'seller'})
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                      p.status === 'in_transit' ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'
                    }`}
                  >
                    {STATUS_LABELS[p.status]}
                  </span>
                </td>
              </tr>
            ))}
            {filteredPermits.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-ink-muted">
                  {permits.length === 0 ? 'No gold registered yet.' : 'No permits match your search.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <PermitDrawer
        permitId={openPermitId}
        onClose={() => setOpenPermitId(null)}
        onSaved={load}
      />
    </>
  )
}
