import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { StageBadge } from '../../components/process/StageBadge'
import { StageTracker } from '../../components/process/StageTracker'
import { Button } from '../../components/ui/Button'
import { PageHeader } from '../../components/ui/PageHeader'
import { advanceRegistrationStage, getRegistration, type Registration } from '../../lib/api'

function formatTzs(amount: number): string {
  return new Intl.NumberFormat('en-TZ', { maximumFractionDigits: 0 }).format(amount)
}

export function ClientRegistrationDetail() {
  const { id } = useParams<{ id: string }>()
  const [record, setRecord] = useState<Registration | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [advancing, setAdvancing] = useState(false)

  function load() {
    if (!id) return
    getRegistration(id)
      .then(setRecord)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load submission'))
  }

  useEffect(load, [id])

  async function handleAdvance() {
    if (!id) return
    setAdvancing(true)
    setError(null)
    try {
      const updated = await advanceRegistrationStage(id)
      setRecord(updated)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to advance stage')
    } finally {
      setAdvancing(false)
    }
  }

  if (error && !record) {
    return <p className="text-sm font-medium text-red-600">{error}</p>
  }

  if (!record) {
    return <p className="text-sm text-ink-muted">Loading…</p>
  }

  return (
    <>
      <PageHeader
        title={record.clientName}
        description={`Submitted ${new Date(record.submittedAt).toLocaleString()}`}
        action={<StageBadge stage={record.stage} />}
      />

      <div className="mb-8 rounded-md border border-border bg-surface p-6 shadow-sm">
        <h2 className="mb-5 text-sm font-semibold uppercase tracking-wide text-ink-muted">
          Progress
        </h2>
        <StageTracker stage={record.stage} />

        {record.stage === 'payment_completed' && record.paymentAmount !== null && (
          <div className="mt-6 rounded-md bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
            Your account has been credited TZS {formatTzs(record.paymentAmount)}.
          </div>
        )}

        <div className="mt-6 rounded-md border border-dashed border-gold-500 bg-gold-100 px-4 py-3 text-xs text-navy-900">
          <strong>Demo action</strong> - in production, stages advance automatically once Bank
          of Tanzania staff verify the results and confirm payment. This button stands in for
          that until those integrations are connected.
          <div className="mt-2">
            <Button
              variant="ghost"
              onClick={handleAdvance}
              disabled={advancing || record.stage === 'payment_completed'}
            >
              {advancing
                ? 'Advancing…'
                : record.stage === 'payment_completed'
                  ? 'Final stage reached'
                  : 'Advance to next stage →'}
            </Button>
          </div>
        </div>

        {error && <p className="mt-4 text-sm font-medium text-red-600">{error}</p>}
      </div>

      <div className="rounded-md border border-border bg-surface p-6 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-muted">
            Submission details
          </h2>
          <span className="text-xs font-medium text-ink-muted">
            🔒 Locked - this record cannot be altered
          </span>
        </div>

        <dl className="grid grid-cols-1 gap-x-8 gap-y-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-ink-muted">Client contact</dt>
            <dd className="font-medium text-navy-900">{record.clientContact}</dd>
          </div>
          <div>
            <dt className="text-ink-muted">Refinery</dt>
            <dd className="font-medium text-navy-900">{record.refineryName}</dd>
          </div>
          <div>
            <dt className="text-ink-muted">Gold weight</dt>
            <dd className="font-medium text-navy-900">{record.goldWeightGrams} g</dd>
          </div>
          <div>
            <dt className="text-ink-muted">Assay purity</dt>
            <dd className="font-medium text-navy-900">{record.assayPurityPercent}%</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-ink-muted">Assay notes</dt>
            <dd className="font-medium text-navy-900">{record.assayNotes || '—'}</dd>
          </div>
          <div>
            <dt className="text-ink-muted">Signed form</dt>
            <dd className="font-medium text-navy-900">{record.signedFormFileName ?? '—'}</dd>
          </div>
          {record.sourceRef && (
            <div>
              <dt className="text-ink-muted">Source reference</dt>
              <dd className="font-medium text-navy-900">{record.sourceRef}</dd>
            </div>
          )}
        </dl>
      </div>
    </>
  )
}
