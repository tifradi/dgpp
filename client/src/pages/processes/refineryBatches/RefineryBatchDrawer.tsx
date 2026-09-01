import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Drawer } from '../../../components/ui/Drawer'
import { getRefineryBatch, type RefineryBatchDetail } from '../../../lib/api'
import { RefineryResultsTable } from './RefineryResultsTable'

const STATUS_STYLES: Record<RefineryBatchDetail['status'], string> = {
  received: 'bg-slate-200 text-slate-800',
  agreed: 'bg-emerald-100 text-emerald-700',
  disputed: 'bg-red-100 text-red-700',
}

export function RefineryBatchDrawer({ batchId, onClose }: { batchId: string | null; onClose: () => void }) {
  const [batch, setBatch] = useState<RefineryBatchDetail | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!batchId) {
      setBatch(null)
      return
    }
    setError(null)
    getRefineryBatch(batchId)
      .then(setBatch)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load batch'))
  }, [batchId])

  return (
    <Drawer open={batchId !== null} onClose={onClose} title={batch ? batch.batchRef : 'Refinery Batch'}>
      {error && <p className="mb-4 text-sm font-medium text-red-600">{error}</p>}
      {!batch && !error && <p className="text-sm text-ink-muted">Loading…</p>}
      {batch && (
        <div className="flex flex-col gap-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-lg font-semibold text-navy-900">{batch.batchRef}</p>
              <p className="text-sm text-ink-muted">
                {batch.sellerName} &middot; {batch.refineryName}
              </p>
            </div>
            <span className={`rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${STATUS_STYLES[batch.status]}`}>
              {batch.status}
            </span>
          </div>

          <div>
            <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink-muted">Receiving</h3>
            <dl className="grid grid-cols-2 gap-y-3 text-sm">
              <dt className="text-ink-muted">Reference</dt>
              <dd className="text-right font-medium text-navy-900">{batch.reference ?? '—'}</dd>
              <dt className="text-ink-muted">Received weight</dt>
              <dd className="text-right font-medium text-navy-900">{batch.receivedWeightGrams.toLocaleString()} g</dd>
              <dt className="text-ink-muted">Received date</dt>
              <dd className="text-right font-medium text-navy-900">{batch.receivedAt}</dd>
              <dt className="text-ink-muted">Received time</dt>
              <dd className="text-right font-medium text-navy-900">{batch.receivedTime ?? '—'}</dd>
              <dt className="text-ink-muted">Brought by</dt>
              <dd className="text-right font-medium text-navy-900">{batch.broughtByName ?? '—'}</dd>
              <dt className="text-ink-muted">Witnessed by (Mining Commissioner)</dt>
              <dd className="text-right font-medium text-navy-900">{batch.witnessName ?? '—'}</dd>
              <dt className="text-ink-muted">Refinery representative</dt>
              <dd className="text-right font-medium text-navy-900">{batch.refineryRepresentativeName ?? '—'}</dd>
            </dl>
          </div>

          <div>
            <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink-muted">
              Consolidated permits ({batch.permits.length})
            </h3>
            <ul className="flex flex-col gap-2 text-sm">
              {batch.permits.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3">
                  <span className="font-medium text-navy-900">{p.permitNo}</span>
                  <span className="text-right text-ink-muted">
                    {p.mineralTypeName} &middot; {p.netWeightKg} kg before
                    {p.witnessedGrossWeightGrams !== null && p.witnessedNetWeightGrams !== null && (
                      <>
                        {' '}
                        &middot; witnessed {p.witnessedGrossWeightGrams.toLocaleString()} g gross /{' '}
                        {p.witnessedNetWeightGrams.toLocaleString()} g net
                      </>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink-muted">Refinery results</h3>
            <RefineryResultsTable results={batch.results} />
          </div>

          <Link
            to={`/processes/refinery-batches/${batch.id}`}
            className="text-sm font-semibold text-navy-700 hover:text-gold-600"
          >
            Open full page (record results) &rarr;
          </Link>
        </div>
      )}
    </Drawer>
  )
}
