import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { PageHeader } from '../../components/ui/PageHeader'
import { SearchInput } from '../../components/ui/SearchInput'
import { createRegion, getRegions, type Region } from '../../lib/api'
import { matchesSearch } from '../../lib/search'

export function RegionsList() {
  const [regions, setRegions] = useState<Region[]>([])
  const [name, setName] = useState('')
  const [search, setSearch] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const filteredRegions = useMemo(() => regions.filter((r) => matchesSearch(search, r.name)), [regions, search])

  function load() {
    getRegions()
      .then(setRegions)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load regions'))
  }

  useEffect(load, [])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      const region = await createRegion(name)
      setRegions((prev) => [...prev, region].sort((a, b) => a.name.localeCompare(b.name)))
      setName('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create region')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Regions"
        description="Regions and their districts, used when registering a gold seller's address."
      />

      <form
        onSubmit={handleSubmit}
        className="mb-6 flex flex-col gap-3 rounded-md border border-border bg-surface p-4 sm:flex-row sm:items-end"
      >
        <div className="flex-1">
          <label htmlFor="regionName" className="text-sm font-medium text-ink">
            Region name
          </label>
          <input
            id="regionName"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="mt-1 w-full rounded-md border border-border bg-surface-alt px-3 py-2 text-sm outline-none focus:border-navy-700"
          />
        </div>
        <Button type="submit" disabled={submitting}>
          {submitting ? 'Adding…' : 'Add region'}
        </Button>
      </form>

      {error && <p className="mb-4 text-sm font-medium text-red-600">{error}</p>}

      <div className="mb-4">
        <SearchInput value={search} onChange={setSearch} placeholder="Search by region name…" />
      </div>

      <div className="overflow-x-auto rounded-md border border-border bg-surface shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-navy-900 text-white">
            <tr>
              <th className="px-4 py-3 font-medium">Region</th>
              <th className="px-4 py-3 font-medium">Districts</th>
              <th className="px-4 py-3 font-medium" />
            </tr>
          </thead>
          <tbody>
            {filteredRegions.map((r, i) => (
              <tr key={r.id} className={i % 2 === 0 ? 'bg-surface' : 'bg-surface-alt'}>
                <td className="px-4 py-3 font-semibold text-navy-900">{r.name}</td>
                <td className="px-4 py-3 text-ink-muted">{r.districts.length}</td>
                <td className="px-4 py-3 text-right">
                  <Link to={`/regions/${r.id}`} className="font-semibold text-navy-700 hover:text-gold-600">
                    Manage districts &rarr;
                  </Link>
                </td>
              </tr>
            ))}
            {filteredRegions.length === 0 && (
              <tr>
                <td colSpan={3} className="px-4 py-6 text-center text-ink-muted">
                  {regions.length === 0 ? 'No regions registered yet.' : 'No regions match your search.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  )
}
