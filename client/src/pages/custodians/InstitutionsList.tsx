import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { PageHeader } from '../../components/ui/PageHeader'
import { SearchInput } from '../../components/ui/SearchInput'
import { createCustodianInstitution, getCustodianInstitutions, type CustodianInstitution } from '../../lib/api'
import { matchesSearch } from '../../lib/search'

export function InstitutionsList() {
  const [institutions, setInstitutions] = useState<CustodianInstitution[]>([])
  const [name, setName] = useState('')
  const [search, setSearch] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const filteredInstitutions = useMemo(
    () => institutions.filter((inst) => matchesSearch(search, inst.name)),
    [institutions, search],
  )

  function load() {
    getCustodianInstitutions()
      .then(setInstitutions)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load institutions'))
  }

  useEffect(load, [])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      const institution = await createCustodianInstitution(name)
      setInstitutions((prev) => [...prev, institution].sort((a, b) => a.name.localeCompare(b.name)))
      setName('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create institution')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Custodian Institutions"
        description="Institutions approved to act as gold custodians."
        action={
          <Link to="/custodians" className="text-sm font-semibold text-navy-700 hover:text-gold-600">
            &larr; Custodians
          </Link>
        }
      />

      <form
        onSubmit={handleSubmit}
        className="mb-6 flex flex-col gap-3 rounded-md border border-border bg-surface p-4 sm:flex-row sm:items-end"
      >
        <div className="flex-1">
          <label htmlFor="institutionName" className="text-sm font-medium text-ink">
            Institution name
          </label>
          <input
            id="institutionName"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="mt-1 w-full rounded-md border border-border bg-surface-alt px-3 py-2 text-sm outline-none focus:border-navy-700"
          />
        </div>
        <Button type="submit" disabled={submitting}>
          {submitting ? 'Adding…' : 'Add institution'}
        </Button>
      </form>

      {error && <p className="mb-4 text-sm font-medium text-red-600">{error}</p>}

      <div className="mb-4">
        <SearchInput value={search} onChange={setSearch} placeholder="Search by institution name…" />
      </div>

      <div className="overflow-x-auto rounded-md border border-border bg-surface shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-navy-900 text-white">
            <tr>
              <th className="px-4 py-3 font-medium">Institution</th>
            </tr>
          </thead>
          <tbody>
            {filteredInstitutions.map((inst, i) => (
              <tr key={inst.id} className={i % 2 === 0 ? 'bg-surface' : 'bg-surface-alt'}>
                <td className="px-4 py-3 font-semibold text-navy-900">{inst.name}</td>
              </tr>
            ))}
            {filteredInstitutions.length === 0 && (
              <tr>
                <td className="px-4 py-6 text-center text-ink-muted">
                  {institutions.length === 0 ? 'No institutions yet.' : 'No institutions match your search.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  )
}
