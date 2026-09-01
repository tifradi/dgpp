import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { StageBadge } from '../../../components/process/StageBadge'
import { Button } from '../../../components/ui/Button'
import { PageHeader } from '../../../components/ui/PageHeader'
import { SearchInput } from '../../../components/ui/SearchInput'
import { getGoldPurchaseAgreements, type GoldPurchaseAgreement } from '../../../lib/api'
import { matchesSearch } from '../../../lib/search'

export function AgreementsList() {
  const [agreements, setAgreements] = useState<GoldPurchaseAgreement[]>([])
  const [search, setSearch] = useState('')
  const [error, setError] = useState<string | null>(null)

  const filteredAgreements = useMemo(
    () => agreements.filter((a) => matchesSearch(search, a.agreementNo, a.sellerName, a.stage)),
    [agreements, search],
  )

  useEffect(() => {
    getGoldPurchaseAgreements()
      .then(setAgreements)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load agreements'))
  }, [])

  return (
    <>
      <PageHeader
        title="Gold Purchase Agreements"
        description="Agreements between the Bank of Tanzania and sellers whose refinery results have been agreed."
        action={
          <Link to="/processes/agreements/new">
            <Button>New agreement</Button>
          </Link>
        }
      />

      {error && <p className="mb-4 text-sm font-medium text-red-600">{error}</p>}

      <div className="mb-4">
        <SearchInput value={search} onChange={setSearch} placeholder="Search by agreement no., seller, or stage…" />
      </div>

      <div className="overflow-x-auto rounded-md border border-border bg-surface shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-navy-900 text-white">
            <tr>
              <th className="px-4 py-3 font-medium">Agreement No.</th>
              <th className="px-4 py-3 font-medium">Seller</th>
              <th className="px-4 py-3 font-medium">Fine weight</th>
              <th className="px-4 py-3 font-medium">Total value</th>
              <th className="px-4 py-3 font-medium">Stage</th>
              <th className="px-4 py-3 font-medium" />
            </tr>
          </thead>
          <tbody>
            {filteredAgreements.map((a, i) => (
              <tr key={a.id} className={i % 2 === 0 ? 'bg-surface' : 'bg-surface-alt'}>
                <td className="px-4 py-3 font-semibold text-navy-900">{a.agreementNo}</td>
                <td className="px-4 py-3 text-ink-muted">{a.sellerName}</td>
                <td className="px-4 py-3 text-ink-muted">{a.fineWeightGrams.toLocaleString()} g</td>
                <td className="px-4 py-3 text-ink-muted">
                  {a.totalValueTzs === null ? '—' : `TZS ${a.totalValueTzs.toLocaleString()}`}
                </td>
                <td className="px-4 py-3">
                  <StageBadge stage={a.stage} />
                </td>
                <td className="px-4 py-3 text-right">
                  <Link to={`/processes/agreements/${a.id}`} className="font-semibold text-navy-700 hover:text-gold-600">
                    View &rarr;
                  </Link>
                </td>
              </tr>
            ))}
            {filteredAgreements.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-ink-muted">
                  {agreements.length === 0 ? 'No agreements recorded yet.' : 'No agreements match your search.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  )
}
