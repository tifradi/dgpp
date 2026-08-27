import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../../../components/ui/Button'
import { PageHeader } from '../../../components/ui/PageHeader'
import { getLsmConsignments, type LsmConsignment } from '../../../lib/api'

function formatTzs(amount: number): string {
  return new Intl.NumberFormat('en-TZ', { maximumFractionDigits: 0 }).format(amount)
}

export function LsmConsignmentsList() {
  const [consignments, setConsignments] = useState<LsmConsignment[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    getLsmConsignments()
      .then(setConsignments)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load consignments'))
  }, [])

  return (
    <>
      <PageHeader
        title="LSM Consignments"
        description="Consignments recorded for shipment to a refinery - each one raises a 95% prepayment invoice."
        action={
          <Link to="/processes/lsm-consignments/new">
            <Button>Record consignment</Button>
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
              <th className="px-4 py-3 font-medium">Item</th>
              <th className="px-4 py-3 font-medium">Weight (g)</th>
              <th className="px-4 py-3 font-medium">Price/g (TZS)</th>
              <th className="px-4 py-3 font-medium">Total value (TZS)</th>
              <th className="px-4 py-3 font-medium">Recorded</th>
            </tr>
          </thead>
          <tbody>
            {consignments.map((c, i) => (
              <tr key={c.id} className={i % 2 === 0 ? 'bg-surface' : 'bg-surface-alt'}>
                <td className="px-4 py-3 font-semibold text-navy-900">{c.permitNo}</td>
                <td className="px-4 py-3 text-ink-muted">{c.sellerName}</td>
                <td className="px-4 py-3 text-ink-muted">{c.mineralTypeName}</td>
                <td className="px-4 py-3 text-ink-muted">{c.weightGrams.toLocaleString()}</td>
                <td className="px-4 py-3 text-ink-muted">{formatTzs(c.pricePerGramTzs)}</td>
                <td className="px-4 py-3 text-ink-muted">{formatTzs(c.totalValueTzs)}</td>
                <td className="px-4 py-3 text-ink-muted">{new Date(c.createdAt).toLocaleDateString()}</td>
              </tr>
            ))}
            {consignments.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-center text-ink-muted">
                  No consignments recorded yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  )
}
