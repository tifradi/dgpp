import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { PageHeader } from '../../components/ui/PageHeader'
import { getCreditorStatement, type CreditorStatement as Statement } from '../../lib/api'

function formatTzs(amount: number): string {
  return new Intl.NumberFormat('en-TZ', { maximumFractionDigits: 0 }).format(amount)
}

export function CreditorStatement() {
  const { sellerId } = useParams<{ sellerId: string }>()
  const [statement, setStatement] = useState<Statement | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!sellerId) return
    getCreditorStatement(sellerId)
      .then(setStatement)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load creditor statement'))
  }, [sellerId])

  if (!statement) {
    return (
      <>
        <PageHeader title="Creditor Statement" action={<Link to="/creditors">&larr; All creditors</Link>} />
        {error && <p className="text-sm font-medium text-red-600">{error}</p>}
      </>
    )
  }

  return (
    <>
      <PageHeader
        title={statement.sellerName}
        description="Creditor statement - every transaction and the running balance owed."
        action={
          <div className="flex items-center gap-3">
            <Link to="/creditors" className="text-sm font-semibold text-navy-700 hover:text-gold-600">
              &larr; All creditors
            </Link>
            <Link to={`/sellers/${statement.sellerId}`} className="text-sm font-semibold text-navy-700 hover:text-gold-600">
              Seller profile →
            </Link>
          </div>
        }
      />

      <div
        className={`mb-6 max-w-sm rounded-md border px-4 py-3 text-sm font-semibold ${
          statement.balanceTzs > 0
            ? 'border-amber-300 bg-amber-50 text-amber-800'
            : statement.balanceTzs < 0
              ? 'border-red-300 bg-red-50 text-red-700'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800'
        }`}
      >
        Amount owed: TZS {formatTzs(statement.balanceTzs)}
      </div>

      <div className="overflow-x-auto rounded-md border border-border bg-surface shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-navy-900 text-white">
            <tr>
              <th className="px-4 py-3 font-medium">Date</th>
              <th className="px-4 py-3 font-medium">Description</th>
              <th className="px-4 py-3 font-medium">Reference</th>
              <th className="px-4 py-3 font-medium">Debit (TZS)</th>
              <th className="px-4 py-3 font-medium">Credit (TZS)</th>
              <th className="px-4 py-3 font-medium">Balance (TZS)</th>
            </tr>
          </thead>
          <tbody>
            {statement.entries.map((e, i) => (
              <tr key={e.id} className={i % 2 === 0 ? 'bg-surface' : 'bg-surface-alt'}>
                <td className="px-4 py-3 text-ink-muted">{e.transactionDate}</td>
                <td className="px-4 py-3 text-navy-900">{e.description}</td>
                <td className="px-4 py-3 text-ink-muted">{e.reference ?? '—'}</td>
                <td className="px-4 py-3 text-ink-muted">{e.amountDr === null ? '—' : formatTzs(e.amountDr)}</td>
                <td className="px-4 py-3 text-ink-muted">{e.amountCr === null ? '—' : formatTzs(e.amountCr)}</td>
                <td className="px-4 py-3 font-medium text-navy-900">{formatTzs(e.runningBalanceTzs)}</td>
              </tr>
            ))}
            {statement.entries.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-ink-muted">
                  No transactions recorded yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  )
}
