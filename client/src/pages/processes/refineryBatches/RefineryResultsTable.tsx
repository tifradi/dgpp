import { Fragment } from 'react'
import type { RefineryResult, RefineryResultItem } from '../../../lib/api'

function formatTzs(amount: number | null): string {
  if (amount === null) return '—'
  return new Intl.NumberFormat('en-TZ', { maximumFractionDigits: 0 }).format(amount)
}

interface DisplayItem {
  item: RefineryResultItem
  permitRowStart: boolean
  permitRowSpan: number
}

/** Groups consecutive items sharing the same permit so the "Permit No." cell can be row-spanned across them - items from before this feature (permitId null) each get their own single-row group. */
function withPermitGroups(items: RefineryResultItem[]): DisplayItem[] {
  return items.map((item, i) => {
    const isNewGroup = i === 0 || item.permitId === null || item.permitId !== items[i - 1].permitId
    if (!isNewGroup) return { item, permitRowStart: false, permitRowSpan: 0 }
    let span = 1
    if (item.permitId !== null) {
      while (i + span < items.length && items[i + span].permitId === item.permitId) span++
    }
    return { item, permitRowStart: true, permitRowSpan: span }
  })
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
            <th className="px-3 py-2 font-medium">Permit No.</th>
            <th className="px-3 py-2 font-medium">Mineral</th>
            <th className="px-3 py-2 font-medium">Melted (g)</th>
            <th className="px-3 py-2 font-medium">Purity %</th>
            <th className="px-3 py-2 font-medium">Price/g (TZS)</th>
            <th className="px-3 py-2 font-medium">Fine weight (g)</th>
            <th className="px-3 py-2 font-medium">Total value (TZS)</th>
          </tr>
        </thead>
        <tbody>
          {results.map((r) => {
            const displayItems = withPermitGroups(r.items)
            return (
            <Fragment key={r.id}>
              {displayItems.map(({ item, permitRowStart, permitRowSpan }, itemIndex) => (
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
                  {permitRowStart && (
                    <td
                      className={`px-3 py-2 align-top font-medium text-navy-900 ${itemIndex === 0 ? 'border-t-2 border-border' : ''}`}
                      rowSpan={permitRowSpan}
                    >
                      {item.permitNo ?? '—'}
                    </td>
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
                  <td colSpan={9} className="px-3 py-1.5 text-xs text-ink-muted">
                    Notes: {r.notes}
                  </td>
                </tr>
              )}
            </Fragment>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
