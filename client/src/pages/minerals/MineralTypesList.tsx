import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { PageHeader } from '../../components/ui/PageHeader'
import { SearchInput } from '../../components/ui/SearchInput'
import {
  activateMineralType,
  createMineralType,
  deactivateMineralType,
  getMineralTypes,
  type MineralType,
} from '../../lib/api'
import { matchesSearch } from '../../lib/search'

export function MineralTypesList() {
  const [types, setTypes] = useState<MineralType[]>([])
  const [name, setName] = useState('')
  const [search, setSearch] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [togglingId, setTogglingId] = useState<string | null>(null)

  const filteredTypes = useMemo(() => types.filter((t) => matchesSearch(search, t.name, t.status)), [types, search])

  function load() {
    getMineralTypes()
      .then(setTypes)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load mineral types'))
  }

  useEffect(load, [])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      const type = await createMineralType(name)
      setTypes((prev) => [...prev, type].sort((a, b) => a.name.localeCompare(b.name)))
      setName('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create mineral type')
    } finally {
      setSubmitting(false)
    }
  }

  async function toggleStatus(type: MineralType) {
    setTogglingId(type.id)
    setError(null)
    try {
      const updated = type.status === 'active' ? await deactivateMineralType(type.id) : await activateMineralType(type.id)
      setTypes((prev) => prev.map((t) => (t.id === updated.id ? updated : t)))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update mineral type')
    } finally {
      setTogglingId(null)
    }
  }

  return (
    <>
      <PageHeader
        title="Mineral Types"
        description="Minerals that can be registered on a gold registration/permit."
        action={
          <Link to="/processes/permits/new" className="text-sm font-semibold text-navy-700 hover:text-gold-600">
            &larr; Gold Registration
          </Link>
        }
      />

      <form
        onSubmit={handleSubmit}
        className="mb-6 flex flex-col gap-3 rounded-md border border-border bg-surface p-4 sm:flex-row sm:items-end"
      >
        <div className="flex-1">
          <label htmlFor="mineralTypeName" className="text-sm font-medium text-ink">
            Mineral type name
          </label>
          <input
            id="mineralTypeName"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="mt-1 w-full rounded-md border border-border bg-surface-alt px-3 py-2 text-sm outline-none focus:border-navy-700"
          />
        </div>
        <Button type="submit" disabled={submitting}>
          {submitting ? 'Adding…' : 'Add mineral type'}
        </Button>
      </form>

      {error && <p className="mb-4 text-sm font-medium text-red-600">{error}</p>}

      <div className="mb-4">
        <SearchInput value={search} onChange={setSearch} placeholder="Search by mineral type name…" />
      </div>

      <div className="overflow-x-auto rounded-md border border-border bg-surface shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-navy-900 text-white">
            <tr>
              <th className="px-4 py-3 font-medium">Mineral type</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium" />
            </tr>
          </thead>
          <tbody>
            {filteredTypes.map((t, i) => (
              <tr key={t.id} className={i % 2 === 0 ? 'bg-surface' : 'bg-surface-alt'}>
                <td className="px-4 py-3 font-semibold text-navy-900">{t.name}</td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${
                      t.status === 'active' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
                    }`}
                  >
                    {t.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    disabled={togglingId === t.id}
                    onClick={() => toggleStatus(t)}
                    className="text-sm font-semibold text-navy-700 hover:text-gold-600 disabled:opacity-60"
                  >
                    {togglingId === t.id ? 'Updating…' : t.status === 'active' ? 'Deactivate' : 'Activate'}
                  </button>
                </td>
              </tr>
            ))}
            {filteredTypes.length === 0 && (
              <tr>
                <td colSpan={3} className="px-4 py-6 text-center text-ink-muted">
                  {types.length === 0 ? 'No mineral types yet.' : 'No mineral types match your search.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  )
}
