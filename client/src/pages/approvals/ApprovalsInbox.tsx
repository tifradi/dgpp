import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { PageHeader } from '../../components/ui/PageHeader'
import { getPendingApprovals, type ApprovalStep, type PendingApproval } from '../../lib/api'

function formatTzs(amount: number | null): string {
  if (amount === null) return '—'
  return new Intl.NumberFormat('en-TZ', { maximumFractionDigits: 0 }).format(amount)
}

function stepLabel(step: ApprovalStep, requiredRole: string): string {
  if (step === 'gfo') return 'GFO verification'
  if (step === 'verifier1') return 'Verifier1 review'
  return `Final approval — ${requiredRole}`
}

export function ApprovalsInbox() {
  const [items, setItems] = useState<PendingApproval[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    getPendingApprovals()
      .then(setItems)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load pending approvals'))
  }, [])

  return (
    <>
      <PageHeader
        title="Approvals Inbox"
        description="Gold Purchase Agreements waiting on your approval, across every stage of the chain."
      />

      {error && <p className="mb-4 text-sm font-medium text-red-600">{error}</p>}

      <div className="overflow-x-auto rounded-md border border-border bg-surface shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-navy-900 text-white">
            <tr>
              <th className="px-4 py-3 font-medium">Agreement No.</th>
              <th className="px-4 py-3 font-medium">Seller</th>
              <th className="px-4 py-3 font-medium">Total value (TZS)</th>
              <th className="px-4 py-3 font-medium">Awaiting</th>
              <th className="px-4 py-3 font-medium" />
            </tr>
          </thead>
          <tbody>
            {items.map((item, i) => (
              <tr key={item.id} className={i % 2 === 0 ? 'bg-surface' : 'bg-surface-alt'}>
                <td className="px-4 py-3 font-semibold text-navy-900">{item.agreementNo}</td>
                <td className="px-4 py-3 text-ink-muted">{item.sellerName}</td>
                <td className="px-4 py-3 text-ink-muted">{formatTzs(item.totalValueTzs)}</td>
                <td className="px-4 py-3">
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
                    {stepLabel(item.step, item.requiredRole)}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <Link
                    to={`/processes/agreements/${item.id}`}
                    className="font-semibold text-navy-700 hover:text-gold-600"
                  >
                    Review →
                  </Link>
                </td>
              </tr>
            ))}
            {items.length === 0 && !error && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-ink-muted">
                  Nothing waiting on your approval.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  )
}
