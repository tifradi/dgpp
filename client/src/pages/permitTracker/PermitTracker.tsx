import { useState, type FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { PageHeader } from '../../components/ui/PageHeader'
import { getPermitTrackerStatus, type PermitTrackerResult } from '../../lib/api'
import { PermitTimeline } from './PermitTimeline'

const inputClass =
  'mt-1 w-full rounded-md border border-border bg-surface-alt px-3 py-2 text-sm outline-none focus:border-navy-700'

export function PermitTracker() {
  const [permitNo, setPermitNo] = useState('')
  const [result, setResult] = useState<PermitTrackerResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!permitNo.trim()) return
    setError(null)
    setResult(null)
    setLoading(true)
    try {
      const data = await getPermitTrackerStatus(permitNo.trim())
      setResult(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Permit not found')
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Permit Tracker"
        description="Look up a permit's registration, receiving, assay, and payment status by permit number."
      />

      <form onSubmit={handleSubmit} className="mb-6 flex max-w-lg items-end gap-3">
        <div className="flex-1">
          <label htmlFor="permitNo" className="text-sm font-medium text-ink">
            Permit number
          </label>
          <input
            id="permitNo"
            value={permitNo}
            onChange={(e) => setPermitNo(e.target.value)}
            placeholder="e.g. PERMIT-0001"
            required
            className={inputClass}
          />
        </div>
        <Button type="submit" disabled={loading}>
          {loading ? 'Searching…' : 'Search'}
        </Button>
      </form>

      {error && <p className="mb-4 text-sm font-medium text-red-600">{error}</p>}
      {result && <PermitTimeline result={result} />}
    </>
  )
}
