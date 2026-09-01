import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { PageHeader } from '../../components/ui/PageHeader'
import { SearchInput } from '../../components/ui/SearchInput'
import { getSellers, type Seller } from '../../lib/api'
import { matchesSearch } from '../../lib/search'

export function SellersList() {
  const [sellers, setSellers] = useState<Seller[]>([])
  const [search, setSearch] = useState('')
  const [error, setError] = useState<string | null>(null)

  const filteredSellers = useMemo(
    () =>
      sellers.filter((s) =>
        matchesSearch(search, s.name, s.miningDealerLicenseNo, s.tinVrnNo, s.regionName, s.districtName, s.sellerType),
      ),
    [sellers, search],
  )

  useEffect(() => {
    getSellers()
      .then(setSellers)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load sellers'))
  }, [])

  return (
    <>
      <PageHeader
        title="Gold Sellers"
        description="Licensed dealers registered to sell gold to the Bank of Tanzania."
        action={
          <Link to="/sellers/new">
            <Button>New seller</Button>
          </Link>
        }
      />

      {error && <p className="mb-4 text-sm font-medium text-red-600">{error}</p>}

      <div className="mb-4">
        <SearchInput value={search} onChange={setSearch} placeholder="Search by name, license no., TIN/VRN, or region…" />
      </div>

      <div className="overflow-x-auto rounded-md border border-border bg-surface shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-navy-900 text-white">
            <tr>
              <th className="px-4 py-3 font-medium">Name</th>
              <th className="px-4 py-3 font-medium">Type</th>
              <th className="px-4 py-3 font-medium">License No.</th>
              <th className="px-4 py-3 font-medium">TIN/VRN</th>
              <th className="px-4 py-3 font-medium">Region</th>
              <th className="px-4 py-3 font-medium">Bank accounts</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium" />
            </tr>
          </thead>
          <tbody>
            {filteredSellers.map((s, i) => (
              <tr key={s.id} className={i % 2 === 0 ? 'bg-surface' : 'bg-surface-alt'}>
                <td className="px-4 py-3 font-semibold text-navy-900">{s.name}</td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                      s.sellerType === 'LSM' ? 'bg-navy-100 text-navy-800' : 'bg-gold-100 text-gold-700'
                    }`}
                  >
                    {s.sellerType}
                  </span>
                </td>
                <td className="px-4 py-3 text-ink-muted">{s.miningDealerLicenseNo}</td>
                <td className="px-4 py-3 text-ink-muted">{s.tinVrnNo}</td>
                <td className="px-4 py-3 text-ink-muted">
                  {s.districtName ? `${s.districtName}, ${s.regionName}` : (s.regionName ?? '—')}
                </td>
                <td className="px-4 py-3 text-ink-muted">{s.bankAccounts.length}</td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${
                      s.status === 'active' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
                    }`}
                  >
                    {s.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <Link to={`/sellers/${s.id}`} className="font-semibold text-navy-700 hover:text-gold-600">
                    View &rarr;
                  </Link>
                </td>
              </tr>
            ))}
            {filteredSellers.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-6 text-center text-ink-muted">
                  {sellers.length === 0 ? 'No sellers registered yet.' : 'No sellers match your search.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  )
}
