import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { PageHeader } from '../../components/ui/PageHeader'
import { getLsmSettlementReport, type LsmSettlementRow } from '../../lib/api'

function formatTzs(amount: number): string {
  return new Intl.NumberFormat('en-TZ', { maximumFractionDigits: 0 }).format(amount)
}

export function LsmSettlementReport() {
  const [rows, setRows] = useState<LsmSettlementRow[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    getLsmSettlementReport()
      .then(setRows)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load report'))
  }, [])

  return (
    <>
      <PageHeader
        title="LSM Over/Underpayment Report"
        description="Declared consignment value vs. confirmed refinery result value, per shipment."
        action={
          <Link to="/invoices" className="text-sm font-semibold text-navy-700 hover:text-gold-600">
            &larr; Invoices
          </Link>
        }
      />

      {error && <p className="mb-4 text-sm font-medium text-red-600">{error}</p>}

      <div className="overflow-x-auto rounded-md border border-border bg-surface shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-navy-900 text-white">
            <tr>
              <th className="px-4 py-3 font-medium">Permit</th>
              <th className="px-4 py-3 font-medium">Seller</th>
              <th className="px-4 py-3 font-medium">Agreement</th>
              <th className="px-4 py-3 font-medium">Declared value (TZS)</th>
              <th className="px-4 py-3 font-medium">Confirmed value (TZS)</th>
              <th className="px-4 py-3 font-medium">Variance (TZS)</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.consignmentId} className={i % 2 === 0 ? 'bg-surface' : 'bg-surface-alt'}>
                <td className="px-4 py-3 font-semibold text-navy-900">{r.permitNo}</td>
                <td className="px-4 py-3 text-ink-muted">{r.sellerName}</td>
                <td className="px-4 py-3 text-ink-muted">
                  {r.agreementId ? (
                    <Link to={`/processes/agreements/${r.agreementId}`} className="hover:text-gold-600">
                      {r.agreementNo}
                    </Link>
                  ) : (
                    'Pending'
                  )}
                </td>
                <td className="px-4 py-3 text-ink-muted">{formatTzs(r.declaredValueTzs)}</td>
                <td className="px-4 py-3 text-ink-muted">
                  {r.confirmedValueTzs === null ? '—' : formatTzs(r.confirmedValueTzs)}
                </td>
                <td
                  className={`px-4 py-3 font-medium ${
                    r.varianceTzs === null
                      ? 'text-ink-muted'
                      : r.varianceTzs > 0
                        ? 'text-emerald-700'
                        : r.varianceTzs < 0
                          ? 'text-red-600'
                          : 'text-ink-muted'
                  }`}
                >
                  {r.varianceTzs === null ? '—' : formatTzs(r.varianceTzs)}
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-ink-muted">
                  No LSM consignments recorded yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  )
}
