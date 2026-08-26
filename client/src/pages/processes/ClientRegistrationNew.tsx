import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { PageHeader } from '../../components/ui/PageHeader'
import { createRegistration } from '../../lib/api'

type Decision = 'agree' | 'dispute'

export function ClientRegistrationNew() {
  const [clientName, setClientName] = useState('')
  const [clientContact, setClientContact] = useState('')
  const [refineryName, setRefineryName] = useState('')
  const [goldWeightGrams, setGoldWeightGrams] = useState('')
  const [assayPurityPercent, setAssayPurityPercent] = useState('')
  const [assayNotes, setAssayNotes] = useState('')
  const [decision, setDecision] = useState<Decision>('agree')
  const [signedForm, setSignedForm] = useState<File | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const navigate = useNavigate()

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)

    if (decision === 'dispute') {
      setError(
        'This submission cannot be recorded while you dispute the assay results. Please take your sample to another refinery, then start a new submission once you reach agreement.',
      )
      return
    }

    if (!signedForm) {
      setError('Please attach the signed results form before submitting.')
      return
    }

    setSubmitting(true)
    try {
      const record = await createRegistration({
        clientName,
        clientContact,
        refineryName,
        goldWeightGrams,
        assayPurityPercent,
        assayNotes,
        signedForm,
      })
      navigate(`/processes/client-registration/${record.id}`, { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit registration')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <PageHeader
        title="New Client Registration"
        description="Capture the refinery's assay results and the client's decision. Once submitted with agreement, this record is locked."
      />

      <form onSubmit={handleSubmit} className="max-w-3xl rounded-md border border-border bg-surface p-6 shadow-sm">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="clientName" className="text-sm font-medium text-ink">
              Client name
            </label>
            <input
              id="clientName"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              required
              className="mt-1 w-full rounded-md border border-border bg-surface-alt px-3 py-2 text-sm outline-none focus:border-navy-700"
            />
          </div>
          <div>
            <label htmlFor="clientContact" className="text-sm font-medium text-ink">
              Client contact (phone or email)
            </label>
            <input
              id="clientContact"
              value={clientContact}
              onChange={(e) => setClientContact(e.target.value)}
              required
              className="mt-1 w-full rounded-md border border-border bg-surface-alt px-3 py-2 text-sm outline-none focus:border-navy-700"
            />
          </div>
          <div>
            <label htmlFor="refineryName" className="text-sm font-medium text-ink">
              Refinery
            </label>
            <input
              id="refineryName"
              value={refineryName}
              onChange={(e) => setRefineryName(e.target.value)}
              required
              className="mt-1 w-full rounded-md border border-border bg-surface-alt px-3 py-2 text-sm outline-none focus:border-navy-700"
            />
          </div>
          <div>
            <label htmlFor="goldWeightGrams" className="text-sm font-medium text-ink">
              Gold weight (grams)
            </label>
            <input
              id="goldWeightGrams"
              type="number"
              step="0.01"
              min="0"
              value={goldWeightGrams}
              onChange={(e) => setGoldWeightGrams(e.target.value)}
              required
              className="mt-1 w-full rounded-md border border-border bg-surface-alt px-3 py-2 text-sm outline-none focus:border-navy-700"
            />
          </div>
          <div>
            <label htmlFor="assayPurityPercent" className="text-sm font-medium text-ink">
              Assay purity (%)
            </label>
            <input
              id="assayPurityPercent"
              type="number"
              step="0.01"
              min="0"
              max="100"
              value={assayPurityPercent}
              onChange={(e) => setAssayPurityPercent(e.target.value)}
              required
              className="mt-1 w-full rounded-md border border-border bg-surface-alt px-3 py-2 text-sm outline-none focus:border-navy-700"
            />
          </div>
          <div>
            <label htmlFor="signedForm" className="text-sm font-medium text-ink">
              Signed results form
            </label>
            <input
              id="signedForm"
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              onChange={(e) => setSignedForm(e.target.files?.[0] ?? null)}
              className="mt-1 w-full rounded-md border border-border bg-surface-alt px-3 py-1.5 text-sm outline-none file:mr-3 file:rounded file:border-0 file:bg-navy-800 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white"
            />
          </div>
        </div>

        <div className="mt-5">
          <label htmlFor="assayNotes" className="text-sm font-medium text-ink">
            Assay result notes
          </label>
          <textarea
            id="assayNotes"
            rows={3}
            value={assayNotes}
            onChange={(e) => setAssayNotes(e.target.value)}
            className="mt-1 w-full rounded-md border border-border bg-surface-alt px-3 py-2 text-sm outline-none focus:border-navy-700"
          />
        </div>

        <fieldset className="mt-5">
          <legend className="text-sm font-medium text-ink">Client decision</legend>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:gap-6">
            <label className="flex items-center gap-2 text-sm text-ink">
              <input
                type="radio"
                name="decision"
                value="agree"
                checked={decision === 'agree'}
                onChange={() => setDecision('agree')}
              />
              I agree with the assay results
            </label>
            <label className="flex items-center gap-2 text-sm text-ink">
              <input
                type="radio"
                name="decision"
                value="dispute"
                checked={decision === 'dispute'}
                onChange={() => setDecision('dispute')}
              />
              I want to take my sample to another refinery
            </label>
          </div>
        </fieldset>

        {error && (
          <p role="alert" className="mt-4 text-sm font-medium text-red-600">
            {error}
          </p>
        )}

        <p className="mt-5 text-xs text-ink-muted">
          Once submitted with agreement, this record is locked and cannot be altered.
        </p>

        <Button type="submit" disabled={submitting} className="mt-3">
          {submitting ? 'Submitting…' : 'Submit registration'}
        </Button>
      </form>
    </>
  )
}
