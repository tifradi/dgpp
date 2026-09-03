import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { PageHeader } from '../../components/ui/PageHeader'
import { SearchInput } from '../../components/ui/SearchInput'
import { getPaymentInstructions, type PaymentInstruction, type PaymentInstructionStatus } from '../../lib/api'
import { matchesSearch } from '../../lib/search'

const inputClass =
  'mt-1 w-full rounded-md border border-border bg-surface-alt px-3 py-2 text-sm outline-none focus:border-navy-700'

const STATUS_STYLES: Record<PaymentInstructionStatus, string> = {
  pending: 'bg-amber-100 text-amber-700',
  completed: 'bg-emerald-100 text-emerald-700',
  failed: 'bg-red-100 text-red-700',
}

function formatTzs(amount: number): string {
  return new Intl.NumberFormat('en-TZ', { maximumFractionDigits: 0 }).format(amount)
}

export function PaymentInstructionsList() {
  const [instructions, setInstructions] = useState<PaymentInstruction[]>([])
  const [statusFilter, setStatusFilter] = useState<PaymentInstructionStatus | ''>('pending')
  const [search, setSearch] = useState('')
  const [error, setError] = useState<string | null>(null)

  const filteredInstructions = useMemo(
    () =>
      instructions.filter((i) =>
        matchesSearch(search, i.sellerName, i.invoiceNo, i.agreementNo, i.externalReference, i.accountNo),
      ),
    [instructions, search],
  )

  function load() {
    getPaymentInstructions({ status: statusFilter || undefined })
      .then(setInstructions)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load payment instructions'))
  }

  useEffect(load, [statusFilter])

  return (
    <>
      <PageHeader
        title="Payment Instructions"
        description="The interface table shared with the external payment system - what's been handed off to pay, and what it's reported back."
        action={
          <Link to="/invoices" className="text-sm font-semibold text-navy-700 hover:text-gold-600">
            &larr; Invoices
          </Link>
        }
      />

      <div className="mb-4 flex gap-3">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as PaymentInstructionStatus | '')}
          className={`${inputClass} mt-0 w-48`}
        >
          <option value="">All statuses</option>
          <option value="pending">Pending</option>
          <option value="completed">Completed</option>
          <option value="failed">Failed</option>
        </select>
      </div>

      {error && <p className="mb-4 text-sm font-medium text-red-600">{error}</p>}

      <div className="mb-4">
        <SearchInput value={search} onChange={setSearch} placeholder="Search by seller, invoice, agreement, or reference…" />
      </div>

      <div className="overflow-x-auto rounded-md border border-border bg-surface shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-navy-900 text-white">
            <tr>
              <th className="px-4 py-3 font-medium">Seller</th>
              <th className="px-4 py-3 font-medium">Invoice</th>
              <th className="px-4 py-3 font-medium">Agreement</th>
              <th className="px-4 py-3 font-medium">Amount (TZS)</th>
              <th className="px-4 py-3 font-medium">Bank account</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">External reference</th>
            </tr>
          </thead>
          <tbody>
            {filteredInstructions.map((instr, i) => (
              <tr key={instr.id} className={i % 2 === 0 ? 'bg-surface' : 'bg-surface-alt'}>
                <td className="px-4 py-3 font-semibold text-navy-900">
                  <Link to={`/creditors/${instr.sellerId}`} className="hover:text-gold-600">
                    {instr.sellerName}
                  </Link>
                </td>
                <td className="px-4 py-3 text-ink-muted">
                  {instr.invoiceNo} <span className="text-xs capitalize">({instr.invoiceType})</span>
                </td>
                <td className="px-4 py-3 text-ink-muted">
                  {instr.agreementId ? (
                    <Link to={`/processes/agreements/${instr.agreementId}`} className="hover:text-gold-600">
                      {instr.agreementNo}
                    </Link>
                  ) : (
                    '—'
                  )}
                </td>
                <td className="px-4 py-3 text-ink-muted">{formatTzs(instr.amountTzs)}</td>
                <td className="px-4 py-3 text-ink-muted">
                  {instr.bankName} &middot; {instr.accountNo}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${STATUS_STYLES[instr.status]}`}
                  >
                    {instr.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-ink-muted">{instr.externalReference ?? '—'}</td>
              </tr>
            ))}
            {filteredInstructions.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-center text-ink-muted">
                  {instructions.length === 0
                    ? 'No payment instructions found.'
                    : 'No payment instructions match your search.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  )
}
