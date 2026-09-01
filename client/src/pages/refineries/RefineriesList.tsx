import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { PageHeader } from '../../components/ui/PageHeader'
import { SearchInput } from '../../components/ui/SearchInput'
import { createRefinery, getRefineries, type Refinery } from '../../lib/api'
import { matchesSearch } from '../../lib/search'

const inputClass =
  'mt-1 w-full rounded-md border border-border bg-surface-alt px-3 py-2 text-sm outline-none focus:border-navy-700'
const labelClass = 'text-sm font-medium text-ink'

export function RefineriesList() {
  const [refineries, setRefineries] = useState<Refinery[]>([])
  const [name, setName] = useState('')
  const [address, setAddress] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [search, setSearch] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const filteredRefineries = useMemo(
    () => refineries.filter((r) => matchesSearch(search, r.name, r.address, r.phone, r.email)),
    [refineries, search],
  )

  function load() {
    getRefineries()
      .then(setRefineries)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load refineries'))
  }

  useEffect(load, [])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      const refinery = await createRefinery({ name, address, phone, email })
      setRefineries((prev) => [...prev, refinery].sort((a, b) => a.name.localeCompare(b.name)))
      setName('')
      setAddress('')
      setPhone('')
      setEmail('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create refinery')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Refineries"
        description="Refineries that assay and smelt gold on behalf of the Bank of Tanzania."
      />

      <form onSubmit={handleSubmit} className="mb-6 rounded-md border border-border bg-surface p-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="refineryName" className={labelClass}>
              Refinery name
            </label>
            <input
              id="refineryName"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="refineryAddress" className={labelClass}>
              Address
            </label>
            <input
              id="refineryAddress"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="refineryPhone" className={labelClass}>
              Phone
            </label>
            <input
              id="refineryPhone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="refineryEmail" className={labelClass}>
              Email
            </label>
            <input
              id="refineryEmail"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>
        <Button type="submit" disabled={submitting} className="mt-4">
          {submitting ? 'Adding…' : 'Add refinery'}
        </Button>
      </form>

      {error && <p className="mb-4 text-sm font-medium text-red-600">{error}</p>}

      <div className="mb-4">
        <SearchInput value={search} onChange={setSearch} placeholder="Search by name, address, phone, or email…" />
      </div>

      <div className="overflow-x-auto rounded-md border border-border bg-surface shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-navy-900 text-white">
            <tr>
              <th className="px-4 py-3 font-medium">Name</th>
              <th className="px-4 py-3 font-medium">Address</th>
              <th className="px-4 py-3 font-medium">Phone</th>
              <th className="px-4 py-3 font-medium">Email</th>
            </tr>
          </thead>
          <tbody>
            {filteredRefineries.map((r, i) => (
              <tr key={r.id} className={i % 2 === 0 ? 'bg-surface' : 'bg-surface-alt'}>
                <td className="px-4 py-3 font-semibold text-navy-900">{r.name}</td>
                <td className="px-4 py-3 text-ink-muted">{r.address ?? '—'}</td>
                <td className="px-4 py-3 text-ink-muted">{r.phone ?? '—'}</td>
                <td className="px-4 py-3 text-ink-muted">{r.email ?? '—'}</td>
              </tr>
            ))}
            {filteredRefineries.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-ink-muted">
                  {refineries.length === 0 ? 'No refineries registered yet.' : 'No refineries match your search.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  )
}
