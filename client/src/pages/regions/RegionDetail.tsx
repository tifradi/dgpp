import { useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { PageHeader } from '../../components/ui/PageHeader'
import { createDistrict, getRegion, type Region } from '../../lib/api'

export function RegionDetail() {
  const { id } = useParams<{ id: string }>()
  const [region, setRegion] = useState<Region | null>(null)
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  function load() {
    if (!id) return
    getRegion(id)
      .then(setRegion)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load region'))
  }

  useEffect(load, [id])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!id) return
    setError(null)
    setSubmitting(true)
    try {
      const district = await createDistrict(id, name)
      setRegion((prev) =>
        prev
          ? { ...prev, districts: [...prev.districts, district].sort((a, b) => a.name.localeCompare(b.name)) }
          : prev,
      )
      setName('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create district')
    } finally {
      setSubmitting(false)
    }
  }

  if (!region) {
    return (
      <>
        <PageHeader title="Region" />
        {error && <p className="text-sm font-medium text-red-600">{error}</p>}
      </>
    )
  }

  return (
    <>
      <PageHeader
        title={region.name}
        description="Manage the districts available when sellers register their address in this region."
        action={
          <Link to="/regions" className="text-sm font-semibold text-navy-700 hover:text-gold-600">
            &larr; All regions
          </Link>
        }
      />

      <form
        onSubmit={handleSubmit}
        className="mb-6 flex flex-col gap-3 rounded-md border border-border bg-surface p-4 sm:flex-row sm:items-end"
      >
        <div className="flex-1">
          <label htmlFor="districtName" className="text-sm font-medium text-ink">
            District name
          </label>
          <input
            id="districtName"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="mt-1 w-full rounded-md border border-border bg-surface-alt px-3 py-2 text-sm outline-none focus:border-navy-700"
          />
        </div>
        <Button type="submit" disabled={submitting}>
          {submitting ? 'Adding…' : 'Add district'}
        </Button>
      </form>

      {error && <p className="mb-4 text-sm font-medium text-red-600">{error}</p>}

      <div className="overflow-x-auto rounded-md border border-border bg-surface shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-navy-900 text-white">
            <tr>
              <th className="px-4 py-3 font-medium">District</th>
            </tr>
          </thead>
          <tbody>
            {region.districts.map((district, i) => (
              <tr key={district.id} className={i % 2 === 0 ? 'bg-surface' : 'bg-surface-alt'}>
                <td className="px-4 py-3 font-semibold text-navy-900">{district.name}</td>
              </tr>
            ))}
            {region.districts.length === 0 && (
              <tr>
                <td className="px-4 py-6 text-center text-ink-muted">No districts yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  )
}
