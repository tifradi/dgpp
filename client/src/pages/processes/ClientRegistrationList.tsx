import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { StageBadge } from '../../components/process/StageBadge'
import { Button } from '../../components/ui/Button'
import { PageHeader } from '../../components/ui/PageHeader'
import { getRegistrations, type Registration } from '../../lib/api'

export function ClientRegistrationList() {
  const [registrations, setRegistrations] = useState<Registration[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    getRegistrations()
      .then(setRegistrations)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load submissions'))
  }, [])

  return (
    <>
      <PageHeader
        title="Client Registration"
        description="Gold assay submissions received from refineries and their progress toward payment."
        action={
          <Link to="/processes/client-registration/new">
            <Button>New submission</Button>
          </Link>
        }
      />

      {error && <p className="mb-4 text-sm font-medium text-red-600">{error}</p>}

      <div className="overflow-x-auto rounded-md border border-border bg-surface shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-navy-900 text-white">
            <tr>
              <th className="px-4 py-3 font-medium">Client</th>
              <th className="px-4 py-3 font-medium">Refinery</th>
              <th className="px-4 py-3 font-medium">Gold weight</th>
              <th className="px-4 py-3 font-medium">Stage</th>
              <th className="px-4 py-3 font-medium">Submitted</th>
              <th className="px-4 py-3 font-medium" />
            </tr>
          </thead>
          <tbody>
            {registrations.map((r, i) => (
              <tr key={r.id} className={i % 2 === 0 ? 'bg-surface' : 'bg-surface-alt'}>
                <td className="px-4 py-3 font-semibold text-navy-900">{r.clientName}</td>
                <td className="px-4 py-3 text-ink-muted">{r.refineryName}</td>
                <td className="px-4 py-3 text-ink-muted">{r.goldWeightGrams} g</td>
                <td className="px-4 py-3">
                  <StageBadge stage={r.stage} />
                </td>
                <td className="px-4 py-3 text-ink-muted">
                  {new Date(r.submittedAt).toLocaleDateString()}
                </td>
                <td className="px-4 py-3 text-right">
                  <Link
                    to={`/processes/client-registration/${r.id}`}
                    className="font-semibold text-navy-700 hover:text-gold-600"
                  >
                    View &rarr;
                  </Link>
                </td>
              </tr>
            ))}
            {registrations.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-ink-muted">
                  No submissions yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  )
}
