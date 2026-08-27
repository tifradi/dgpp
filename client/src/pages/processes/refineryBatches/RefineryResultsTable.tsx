import { Fragment } from 'react'
import type { RefineryResult } from '../../../lib/api'

function formatTzs(amount: number | null): string {
  if (amount === null) return '—'
  return new Intl.NumberFormat('en-TZ', { maximumFractionDigits: 0 }).format(amount)
}

export function RefineryResultsTable({ results }: { results: RefineryResult[] }) {
  if (results.length === 0) {
    return <p className="text-sm text-ink-muted">No results recorded yet.</p>
  }

  return (
    <div className="overflow-x-auto rounded-md border border-border">
      <table className="w-full text-left text-sm">
        <thead className="bg-navy-900 text-white">
          <tr>
            <th className="px-3 py-2 font-medium">Result date</th>
            <th className="px-3 py-2 font-medium">Decision</th>
            <th className="px-3 py-2 font-medium">Mineral</th>
            <th className="px-3 py-2 font-medium">Melted (g)</th>
            <th className="px-3 py-2 font-medium">Purity %</th>
            <th className="px-3 py-2 font-medium">Price/g (TZS)</th>
            <th className="px-3 py-2 font-medium">Fine weight (g)</th>
            <th className="px-3 py-2 font-medium">Total value (TZS)</th>
          </tr>
        </thead>
        <tbody>
          {results.map((r) => (
            <Fragment key={r.id}>
              {r.items.map((item, itemIndex) => (
                <tr key={item.id} className="odd:bg-surface even:bg-surface-alt">
                  {itemIndex === 0 && (
                    <>
                      <td className="border-t-2 border-border px-3 py-2 align-top text-ink-muted" rowSpan={r.items.length}>
                        {r.resultDate}
                      </td>
                      <td className="border-t-2 border-border px-3 py-2 align-top" rowSpan={r.items.length}>
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                            r.decision === 'agreed' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
                          }`}
                        >
                          {r.decision === 'agreed' ? 'Agreed' : 'Disputed'}
                        </span>
                      </td>
                    </>
                  )}
                  <td className={`px-3 py-2 font-medium text-navy-900 ${itemIndex === 0 ? 'border-t-2 border-border' : ''}`}>
                    {item.mineralTypeName}
                  </td>
                  <td className={`px-3 py-2 text-ink-muted ${itemIndex === 0 ? 'border-t-2 border-border' : ''}`}>
                    {item.meltedWeightGrams.toLocaleString()}
                  </td>
                  <td className={`px-3 py-2 text-ink-muted ${itemIndex === 0 ? 'border-t-2 border-border' : ''}`}>
                    {item.purityPercent}
                  </td>
                  <td className={`px-3 py-2 text-ink-muted ${itemIndex === 0 ? 'border-t-2 border-border' : ''}`}>
                    {formatTzs(item.pricePerGramTzs)}
                  </td>
                  <td className={`px-3 py-2 text-ink-muted ${itemIndex === 0 ? 'border-t-2 border-border' : ''}`}>
                    {item.fineWeightGrams.toLocaleString()}
                  </td>
                  <td className={`px-3 py-2 font-medium text-navy-900 ${itemIndex === 0 ? 'border-t-2 border-border' : ''}`}>
                    {formatTzs(item.totalValueTzs)}
                  </td>
                </tr>
              ))}
              {r.notes && (
                <tr className="bg-surface-alt">
                  <td colSpan={8} className="px-3 py-1.5 text-xs text-ink-muted">
                    Notes: {r.notes}
                  </td>
                </tr>
              )}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  )
}
