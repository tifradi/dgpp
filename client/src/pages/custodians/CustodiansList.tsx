import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { PageHeader } from '../../components/ui/PageHeader'
import { SearchInput } from '../../components/ui/SearchInput'
import {
  createCustodian,
  getCountries,
  getCustodianInstitutions,
  getCustodians,
  type Country,
  type Custodian,
  type CustodianInstitution,
  type CustodianType,
} from '../../lib/api'
import { matchesSearch } from '../../lib/search'

const inputClass =
  'mt-1 w-full rounded-md border border-border bg-surface-alt px-3 py-2 text-sm outline-none focus:border-navy-700'
const labelClass = 'text-sm font-medium text-ink'

const TYPE_LABELS: Record<CustodianType, string> = {
  country: 'Country only',
  institution: 'Institution only',
  institution_country: 'Institution + Country',
}

export function CustodiansList() {
  const [custodians, setCustodians] = useState<Custodian[]>([])
  const [countries, setCountries] = useState<Country[]>([])
  const [institutions, setInstitutions] = useState<CustodianInstitution[]>([])
  const [type, setType] = useState<CustodianType>('institution_country')
  const [countryId, setCountryId] = useState('')
  const [institutionId, setInstitutionId] = useState('')
  const [search, setSearch] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const filteredCustodians = useMemo(
    () => custodians.filter((c) => matchesSearch(search, c.displayName, TYPE_LABELS[c.type])),
    [custodians, search],
  )

  function load() {
    getCustodians()
      .then(setCustodians)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load custodians'))
  }

  useEffect(load, [])
  useEffect(() => {
    getCountries()
      .then(setCountries)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load countries'))
    getCustodianInstitutions()
      .then(setInstitutions)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load institutions'))
  }, [])

  const needsCountry = type === 'country' || type === 'institution_country'
  const needsInstitution = type === 'institution' || type === 'institution_country'

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      const custodian = await createCustodian({ type, countryId, institutionId })
      setCustodians((prev) => [custodian, ...prev])
      setCountryId('')
      setInstitutionId('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create custodian')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Custodians"
        description="Where the Bank of Tanzania's gold reserves are held - a country, an institution, or both combined."
        action={
          <div className="flex items-center gap-4 text-sm font-semibold text-navy-700">
            <Link to="/custodians/countries" className="hover:text-gold-600">
              Manage countries
            </Link>
            <Link to="/custodians/institutions" className="hover:text-gold-600">
              Manage institutions
            </Link>
          </div>
        }
      />

      <form onSubmit={handleSubmit} className="mb-6 rounded-md border border-border bg-surface p-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="custodianType" className={labelClass}>
              Custodian type
            </label>
            <select
              id="custodianType"
              value={type}
              onChange={(e) => setType(e.target.value as CustodianType)}
              className={inputClass}
            >
              {(Object.entries(TYPE_LABELS) as [CustodianType, string][]).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          {needsInstitution && (
            <div>
              <label htmlFor="institutionId" className={labelClass}>
                Institution
              </label>
              <select
                id="institutionId"
                value={institutionId}
                onChange={(e) => setInstitutionId(e.target.value)}
                required
                className={inputClass}
              >
                <option value="">Select an institution…</option>
                {institutions.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          {needsCountry && (
            <div>
              <label htmlFor="countryId" className={labelClass}>
                Country
              </label>
              <select
                id="countryId"
                value={countryId}
                onChange={(e) => setCountryId(e.target.value)}
                required
                className={inputClass}
              >
                <option value="">Select a country…</option>
                {countries.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
        <Button type="submit" disabled={submitting} className="mt-4">
          {submitting ? 'Adding…' : 'Add custodian'}
        </Button>
      </form>

      {error && <p className="mb-4 text-sm font-medium text-red-600">{error}</p>}

      <div className="mb-4">
        <SearchInput value={search} onChange={setSearch} placeholder="Search by custodian name or type…" />
      </div>

      <div className="overflow-x-auto rounded-md border border-border bg-surface shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-navy-900 text-white">
            <tr>
              <th className="px-4 py-3 font-medium">Custodian</th>
              <th className="px-4 py-3 font-medium">Type</th>
            </tr>
          </thead>
          <tbody>
            {filteredCustodians.map((c, i) => (
              <tr key={c.id} className={i % 2 === 0 ? 'bg-surface' : 'bg-surface-alt'}>
                <td className="px-4 py-3 font-semibold text-navy-900">{c.displayName}</td>
                <td className="px-4 py-3 text-ink-muted">{TYPE_LABELS[c.type]}</td>
              </tr>
            ))}
            {filteredCustodians.length === 0 && (
              <tr>
                <td colSpan={2} className="px-4 py-6 text-center text-ink-muted">
                  {custodians.length === 0 ? 'No custodians registered yet.' : 'No custodians match your search.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  )
}
