import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { PageHeader } from '../../components/ui/PageHeader'
import { SearchInput } from '../../components/ui/SearchInput'
import { getCreditorBalance, getSellers, type Seller } from '../../lib/api'
import { matchesSearch } from '../../lib/search'

function formatTzs(amount: number): string {
  return new Intl.NumberFormat('en-TZ', { maximumFractionDigits: 0 }).format(amount)
}

export function CreditorsList() {
  const [sellers, setSellers] = useState<Seller[]>([])
  const [balances, setBalances] = useState<Map<string, number>>(new Map())
  const [search, setSearch] = useState('')
  const [error, setError] = useState<string | null>(null)

  const filteredSellers = useMemo(
    () => sellers.filter((s) => matchesSearch(search, s.name, s.sellerType)),
    [sellers, search],
  )

  useEffect(() => {
    getSellers()
      .then((all) => {
        const active = all.filter((s) => s.status === 'active')
        setSellers(active)
        Promise.all(active.map((s) => getCreditorBalance(s.id).catch(() => ({ sellerId: s.id, balanceTzs: 0 })))).then(
          (results) => setBalances(new Map(results.map((r) => [r.sellerId, r.balanceTzs]))),
        )
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load sellers'))
  }, [])

  return (
    <>
      <PageHeader title="Creditors" description="Every seller's running balance owed by the Bank of Tanzania." />

      {error && <p className="mb-4 text-sm font-medium text-red-600">{error}</p>}

      <div className="mb-4">
        <SearchInput value={search} onChange={setSearch} placeholder="Search by seller name or type…" />
      </div>

      <div className="overflow-x-auto rounded-md border border-border bg-surface shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-navy-900 text-white">
            <tr>
              <th className="px-4 py-3 font-medium">Seller</th>
              <th className="px-4 py-3 font-medium">Type</th>
              <th className="px-4 py-3 font-medium">Balance owed (TZS)</th>
              <th className="px-4 py-3 font-medium" />
            </tr>
          </thead>
          <tbody>
            {filteredSellers.map((s, i) => {
              const balance = balances.get(s.id) ?? 0
              return (
                <tr key={s.id} className={i % 2 === 0 ? 'bg-surface' : 'bg-surface-alt'}>
                  <td className="px-4 py-3 font-semibold text-navy-900">{s.name}</td>
                  <td className="px-4 py-3 text-ink-muted">{s.sellerType}</td>
                  <td className={`px-4 py-3 font-medium ${balance > 0 ? 'text-amber-700' : balance < 0 ? 'text-red-600' : 'text-ink-muted'}`}>
                    {formatTzs(balance)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link to={`/creditors/${s.id}`} className="font-semibold text-navy-700 hover:text-gold-600">
                      Statement →
                    </Link>
                  </td>
                </tr>
              )
            })}
            {filteredSellers.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-ink-muted">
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
