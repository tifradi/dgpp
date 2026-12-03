import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { PageHeader } from '../../components/ui/PageHeader'
import { SearchInput } from '../../components/ui/SearchInput'
import { createBank, getBanks, type Bank } from '../../lib/api'
import { matchesSearch } from '../../lib/search'

export function BanksList() {
  const [banks, setBanks] = useState<Bank[]>([])
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [search, setSearch] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const filteredBanks = useMemo(() => banks.filter((b) => matchesSearch(search, b.name)), [banks, search])

  function load() {
    getBanks()
      .then(setBanks)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load banks'))
  }

  useEffect(load, [])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      const bank = await createBank(name, code)
      setBanks((prev) => [...prev, bank].sort((a, b) => a.name.localeCompare(b.name)))
      setName('')
      setCode('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create bank')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Banks"
        description="Banks and their branches, used when registering a gold seller's bank accounts."
      />

      <form
        onSubmit={handleSubmit}
        className="mb-6 flex flex-col gap-3 rounded-md border border-border bg-surface p-4 sm:flex-row sm:items-end"
      >
        <div className="flex-1">
          <label htmlFor="bankName" className="text-sm font-medium text-ink">
            Bank name
          </label>
          <input
            id="bankName"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="mt-1 w-full rounded-md border border-border bg-surface-alt px-3 py-2 text-sm outline-none focus:border-navy-700"
          />
        </div>
        <div className="sm:w-40">
          <label htmlFor="bankCode" className="text-sm font-medium text-ink">
            BIC / SWIFT code
          </label>
          <input
            id="bankCode"
            value={code}
            maxLength={11}
            placeholder="e.g. CORUTZTZ"
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            className="mt-1 w-full rounded-md border border-border bg-surface-alt px-3 py-2 font-mono text-sm outline-none focus:border-navy-700"
          />
        </div>
        <Button type="submit" disabled={submitting}>
          {submitting ? 'Adding…' : 'Add bank'}
        </Button>
      </form>

      {error && <p className="mb-4 text-sm font-medium text-red-600">{error}</p>}

      <div className="mb-4">
        <SearchInput value={search} onChange={setSearch} placeholder="Search by bank name…" />
      </div>

      <div className="overflow-x-auto rounded-md border border-border bg-surface shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-navy-900 text-white">
            <tr>
              <th className="px-4 py-3 font-medium">Bank</th>
              <th className="px-4 py-3 font-medium">BIC</th>
              <th className="px-4 py-3 font-medium">Branches</th>
              <th className="px-4 py-3 font-medium" />
            </tr>
          </thead>
          <tbody>
            {filteredBanks.map((b, i) => (
              <tr key={b.id} className={i % 2 === 0 ? 'bg-surface' : 'bg-surface-alt'}>
                <td className="px-4 py-3 font-semibold text-navy-900">{b.name}</td>
                <td className="px-4 py-3 font-mono text-ink-muted">{b.bicCode ?? '—'}</td>
                <td className="px-4 py-3 text-ink-muted">{b.branches.length}</td>
                <td className="px-4 py-3 text-right">
                  <Link to={`/banks/${b.id}`} className="font-semibold text-navy-700 hover:text-gold-600">
                    Manage branches &rarr;
                  </Link>
                </td>
              </tr>
            ))}
            {filteredBanks.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-ink-muted">
                  {banks.length === 0 ? 'No banks registered yet.' : 'No banks match your search.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  )
}
