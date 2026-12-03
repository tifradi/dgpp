import { useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { PageHeader } from '../../components/ui/PageHeader'
import { createBankBranch, getBank, updateBankBicCode, type Bank } from '../../lib/api'

export function BankDetail() {
  const { id } = useParams<{ id: string }>()
  const [bank, setBank] = useState<Bank | null>(null)
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [codeNotice, setCodeNotice] = useState<string | null>(null)
  const [savingCode, setSavingCode] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  function load() {
    if (!id) return
    getBank(id)
      .then((b) => {
        setBank(b)
        setCode(b.bicCode ?? '')
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load bank'))
  }

  useEffect(load, [id])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!id) return
    setError(null)
    setSubmitting(true)
    try {
      const branch = await createBankBranch(id, name)
      setBank((prev) =>
        prev ? { ...prev, branches: [...prev.branches, branch].sort((a, b) => a.name.localeCompare(b.name)) } : prev,
      )
      setName('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create branch')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleSaveCode(e: FormEvent) {
    e.preventDefault()
    if (!id) return
    setError(null)
    setCodeNotice(null)
    setSavingCode(true)
    try {
      const updated = await updateBankBicCode(id, code)
      setBank((prev) => (prev ? { ...prev, bicCode: updated.bicCode } : prev))
      setCodeNotice('BIC code saved.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save BIC code')
    } finally {
      setSavingCode(false)
    }
  }

  if (!bank) {
    return (
      <>
        <PageHeader title="Bank" />
        {error && <p className="text-sm font-medium text-red-600">{error}</p>}
      </>
    )
  }

  return (
    <>
      <PageHeader
        title={bank.name}
        description="Manage the branches available when sellers register a bank account with this bank."
        action={
          <Link to="/banks" className="text-sm font-semibold text-navy-700 hover:text-gold-600">
            &larr; All banks
          </Link>
        }
      />

      <form
        onSubmit={handleSaveCode}
        className="mb-6 flex flex-col gap-3 rounded-md border border-border bg-surface p-4 sm:flex-row sm:items-end"
      >
        <div className="sm:w-48">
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
        <p className="flex-1 text-sm text-ink-muted">
          Sent to iCBS as SUPPLIER_BIC_CODE. Payments to sellers at this bank are held until it is set.
          {codeNotice && <span className="ml-1 font-medium text-emerald-700">{codeNotice}</span>}
        </p>
        <Button type="submit" variant="ghost" disabled={savingCode}>
          {savingCode ? 'Saving…' : 'Save code'}
        </Button>
      </form>

      <form
        onSubmit={handleSubmit}
        className="mb-6 flex flex-col gap-3 rounded-md border border-border bg-surface p-4 sm:flex-row sm:items-end"
      >
        <div className="flex-1">
          <label htmlFor="branchName" className="text-sm font-medium text-ink">
            Branch name
          </label>
          <input
            id="branchName"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="mt-1 w-full rounded-md border border-border bg-surface-alt px-3 py-2 text-sm outline-none focus:border-navy-700"
          />
        </div>
        <Button type="submit" disabled={submitting}>
          {submitting ? 'Adding…' : 'Add branch'}
        </Button>
      </form>

      {error && <p className="mb-4 text-sm font-medium text-red-600">{error}</p>}

      <div className="overflow-x-auto rounded-md border border-border bg-surface shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-navy-900 text-white">
            <tr>
              <th className="px-4 py-3 font-medium">Branch</th>
            </tr>
          </thead>
          <tbody>
            {bank.branches.map((branch, i) => (
              <tr key={branch.id} className={i % 2 === 0 ? 'bg-surface' : 'bg-surface-alt'}>
                <td className="px-4 py-3 font-semibold text-navy-900">{branch.name}</td>
              </tr>
            ))}
            {bank.branches.length === 0 && (
              <tr>
                <td className="px-4 py-6 text-center text-ink-muted">No branches yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  )
}
