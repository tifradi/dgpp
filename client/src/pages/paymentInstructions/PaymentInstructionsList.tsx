import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { PageHeader } from '../../components/ui/PageHeader'
import { SearchInput } from '../../components/ui/SearchInput'
import { useAuth } from '../../context/AuthContext'
import {
  getPaymentInstructions,
  markPaymentInstructionPaid,
  type PaymentInstruction,
  type PaymentInstructionStatus,
} from '../../lib/api'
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

function MarkPaidForm({
  instruction,
  onPaid,
  onCancel,
}: {
  instruction: PaymentInstruction
  onPaid: (updated: PaymentInstruction) => void
  onCancel: () => void
}) {
  const [paidDate, setPaidDate] = useState(new Date().toISOString().slice(0, 10))
  const [paymentReference, setPaymentReference] = useState('')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      const updated = await markPaymentInstructionPaid(instruction.id, { paidDate, paymentReference, notes })
      onPaid(updated)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to mark as paid')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-wrap items-end gap-2">
      <input
        type="date"
        value={paidDate}
        onChange={(e) => setPaidDate(e.target.value)}
        required
        className={`${inputClass} mt-0 w-36`}
      />
      <input
        placeholder="Payment reference"
        value={paymentReference}
        onChange={(e) => setPaymentReference(e.target.value)}
        required
        className={`${inputClass} mt-0 w-40`}
      />
      <input
        placeholder="Notes (optional)"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        className={`${inputClass} mt-0 w-40`}
      />
      <Button type="submit" disabled={submitting}>
        {submitting ? 'Saving…' : 'Confirm'}
      </Button>
      <button type="button" onClick={onCancel} className="text-sm font-semibold text-ink-muted">
        Cancel
      </button>
      {error && <p className="w-full text-xs font-medium text-red-600">{error}</p>}
    </form>
  )
}

export function PaymentInstructionsList() {
  const { user } = useAuth()
  const canMarkPaid = (user?.roles ?? []).some((r) => r === 'Payments Officer' || r === 'Administrator')

  const [instructions, setInstructions] = useState<PaymentInstruction[]>([])
  const [statusFilter, setStatusFilter] = useState<PaymentInstructionStatus | ''>('pending')
  const [search, setSearch] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [markingId, setMarkingId] = useState<string | null>(null)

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

  function handlePaid(updated: PaymentInstruction) {
    setMarkingId(null)
    setInstructions((prev) =>
      prev.map((i) => (i.id === updated.id ? updated : i)).filter((i) => !statusFilter || i.status === statusFilter),
    )
  }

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

      {canMarkPaid && (
        <p className="mb-4 rounded-md border border-dashed border-gold-500 bg-gold-100 px-4 py-3 text-sm text-navy-900">
          "Mark as paid" is a temporary fallback for use until the external payment system is connected - prefer
          letting the real integration close these out once it's live.
        </p>
      )}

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
              <th className="px-4 py-3 font-medium">iCBS</th>
              <th className="px-4 py-3 font-medium">External reference</th>
              {canMarkPaid && <th className="px-4 py-3 font-medium" />}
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
                <td className="px-4 py-3">
                  {instr.icbsPushedAt ? (
                    <span
                      className="text-xs font-semibold text-emerald-700"
                      title={`Sent ${new Date(instr.icbsPushedAt).toLocaleString()} · payment ID ${instr.icbsPaymentId ?? '—'}`}
                    >
                      {instr.icbsStatusDescription ?? (instr.icbsStatus === 'OLD' ? 'Loaded' : 'Sent')}
                      <span className="block font-normal text-ink-muted">Batch {instr.icbsBatchNo}</span>
                    </span>
                  ) : instr.icbsLastError ? (
                    <span className="text-xs font-semibold text-red-600" title={instr.icbsLastError}>
                      {instr.icbsBatchNo ? `Failed (${instr.icbsPushAttempts}×) - retrying` : 'Held'}
                      <span className="block font-normal">{instr.icbsLastError}</span>
                    </span>
                  ) : instr.status === 'pending' ? (
                    <span className="text-xs text-ink-muted">Queued</span>
                  ) : (
                    <span className="text-xs text-ink-muted">—</span>
                  )}
                </td>
                <td className="px-4 py-3 text-ink-muted">{instr.externalReference ?? '—'}</td>
                {canMarkPaid && (
                  <td className="px-4 py-3">
                    {instr.status === 'pending' && !instr.icbsPushedAt &&
                      (markingId === instr.id ? (
                        <MarkPaidForm instruction={instr} onPaid={handlePaid} onCancel={() => setMarkingId(null)} />
                      ) : (
                        <button
                          type="button"
                          onClick={() => setMarkingId(instr.id)}
                          className="font-semibold text-navy-700 hover:text-gold-600"
                        >
                          Mark as paid
                        </button>
                      ))}
                  </td>
                )}
              </tr>
            ))}
            {filteredInstructions.length === 0 && (
              <tr>
                <td colSpan={canMarkPaid ? 9 : 8} className="px-4 py-6 text-center text-ink-muted">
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
