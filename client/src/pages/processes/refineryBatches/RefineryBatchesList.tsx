import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../../../components/ui/Button'
import { PageHeader } from '../../../components/ui/PageHeader'
import { SearchInput } from '../../../components/ui/SearchInput'
import { getRefineryBatches, type RefineryBatch } from '../../../lib/api'
import { matchesSearch } from '../../../lib/search'
import { RefineryBatchDrawer } from './RefineryBatchDrawer'

const STATUS_STYLES: Record<RefineryBatch['status'], string> = {
  received: 'bg-slate-200 text-slate-800',
  agreed: 'bg-emerald-100 text-emerald-700',
  disputed: 'bg-red-100 text-red-700',
}

export function RefineryBatchesList() {
  const [batches, setBatches] = useState<RefineryBatch[]>([])
  const [search, setSearch] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [openBatchId, setOpenBatchId] = useState<string | null>(null)

  const filteredBatches = useMemo(
    () =>
      batches.filter((b) =>
        matchesSearch(search, b.batchRef, b.reference, b.sellerName, b.refineryName, b.status, b.receivedAt, ...b.permitNos),
      ),
    [batches, search],
  )

  useEffect(() => {
    getRefineryBatches()
      .then(setBatches)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load refinery batches'))
  }, [])

  return (
    <>
      <PageHeader
        title="Refinery Receiving"
        description="Consolidated gold lots received at a refinery from one or more transportation permits."
        action={
          <Link to="/processes/refinery-batches/new">
            <Button>Receive at refinery</Button>
          </Link>
        }
      />

      {error && <p className="mb-4 text-sm font-medium text-red-600">{error}</p>}

      <div className="mb-4">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search by receipt no., reference, seller, refinery, or permit no…"
        />
      </div>

      <div className="overflow-x-auto rounded-md border border-border bg-surface shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-navy-900 text-white">
            <tr>
              <th className="px-4 py-3 font-medium">Batch ref.</th>
              <th className="px-4 py-3 font-medium">Seller</th>
              <th className="px-4 py-3 font-medium">Refinery</th>
              <th className="px-4 py-3 font-medium">Permits</th>
              <th className="px-4 py-3 font-medium">Received weight</th>
              <th className="px-4 py-3 font-medium">Received date</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium" />
            </tr>
          </thead>
          <tbody>
            {filteredBatches.map((b, i) => (
              <tr
                key={b.id}
                onClick={() => setOpenBatchId(b.id)}
                className={`cursor-pointer hover:bg-gold-100 ${i % 2 === 0 ? 'bg-surface' : 'bg-surface-alt'}`}
              >
                <td className="px-4 py-3 font-semibold text-navy-900">{b.batchRef}</td>
                <td className="px-4 py-3 text-ink-muted">{b.sellerName}</td>
                <td className="px-4 py-3 text-ink-muted">{b.refineryName}</td>
                <td className="px-4 py-3 text-xs text-ink-muted">
                  {b.permitNos.length === 0 ? (
                    '—'
                  ) : (
                    <>
                      {b.permitNos.slice(0, 2).join(', ')}
                      {b.permitNos.length > 2 && (
                        <span className="text-ink-muted"> +{b.permitNos.length - 2} more</span>
                      )}
                    </>
                  )}
                </td>
                <td className="px-4 py-3 text-ink-muted">{b.receivedWeightGrams.toLocaleString()} g</td>
                <td className="px-4 py-3 text-ink-muted">{b.receivedAt}</td>
                <td className="px-4 py-3">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${STATUS_STYLES[b.status]}`}>
                    {b.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <Link
                    to={`/processes/refinery-batches/${b.id}`}
                    onClick={(e) => e.stopPropagation()}
                    className="font-semibold text-navy-700 hover:text-gold-600"
                  >
                    View &rarr;
                  </Link>
                </td>
              </tr>
            ))}
            {filteredBatches.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-6 text-center text-ink-muted">
                  {batches.length === 0 ? 'No refinery batches recorded yet.' : 'No batches match your search.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <RefineryBatchDrawer batchId={openBatchId} onClose={() => setOpenBatchId(null)} />
    </>
  )
}
