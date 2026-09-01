import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { PageHeader } from '../../components/ui/PageHeader'
import { SearchInput } from '../../components/ui/SearchInput'
import {
  activateMiningLicense,
  createMiningLicense,
  deactivateMiningLicense,
  getMiningLicenses,
  type MiningLicense,
} from '../../lib/api'
import { matchesSearch } from '../../lib/search'

export function MiningLicensesList() {
  const [licenses, setLicenses] = useState<MiningLicense[]>([])
  const [code, setCode] = useState('')
  const [search, setSearch] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [togglingId, setTogglingId] = useState<string | null>(null)

  const filteredLicenses = useMemo(
    () => licenses.filter((l) => matchesSearch(search, l.code, l.status)),
    [licenses, search],
  )

  function load() {
    getMiningLicenses()
      .then(setLicenses)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load mining licenses'))
  }

  useEffect(load, [])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      const license = await createMiningLicense(code)
      setLicenses((prev) => [...prev, license].sort((a, b) => a.code.localeCompare(b.code)))
      setCode('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create mining license')
    } finally {
      setSubmitting(false)
    }
  }

  async function toggleStatus(license: MiningLicense) {
    setTogglingId(license.id)
    setError(null)
    try {
      const updated =
        license.status === 'active' ? await deactivateMiningLicense(license.id) : await activateMiningLicense(license.id)
      setLicenses((prev) => prev.map((l) => (l.id === updated.id ? updated : l)))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update mining license')
    } finally {
      setTogglingId(null)
    }
  }

  return (
    <>
      <PageHeader
        title="Mining Licenses"
        description="Primary Mining License (PML) codes / production sites, as recorded on a gold registration/permit."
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
          <label htmlFor="licenseCode" className="text-sm font-medium text-ink">
            License code
          </label>
          <input
            id="licenseCode"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            required
            className="mt-1 w-full rounded-md border border-border bg-surface-alt px-3 py-2 text-sm outline-none focus:border-navy-700"
          />
        </div>
        <Button type="submit" disabled={submitting}>
          {submitting ? 'Adding…' : 'Add mining license'}
        </Button>
      </form>

      {error && <p className="mb-4 text-sm font-medium text-red-600">{error}</p>}

      <div className="mb-4">
        <SearchInput value={search} onChange={setSearch} placeholder="Search by license code…" />
      </div>

      <div className="overflow-x-auto rounded-md border border-border bg-surface shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-navy-900 text-white">
            <tr>
              <th className="px-4 py-3 font-medium">License code</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium" />
            </tr>
          </thead>
          <tbody>
            {filteredLicenses.map((l, i) => (
              <tr key={l.id} className={i % 2 === 0 ? 'bg-surface' : 'bg-surface-alt'}>
                <td className="px-4 py-3 font-semibold text-navy-900">{l.code}</td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${
                      l.status === 'active' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
                    }`}
                  >
                    {l.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    disabled={togglingId === l.id}
                    onClick={() => toggleStatus(l)}
                    className="text-sm font-semibold text-navy-700 hover:text-gold-600 disabled:opacity-60"
                  >
                    {togglingId === l.id ? 'Updating…' : l.status === 'active' ? 'Deactivate' : 'Activate'}
                  </button>
                </td>
              </tr>
            ))}
            {filteredLicenses.length === 0 && (
              <tr>
                <td colSpan={3} className="px-4 py-6 text-center text-ink-muted">
                  {licenses.length === 0 ? 'No mining licenses yet.' : 'No licenses match your search.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  )
}
