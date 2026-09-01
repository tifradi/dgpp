import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { PageHeader } from '../../components/ui/PageHeader'
import { SearchInput } from '../../components/ui/SearchInput'
import {
  getInvoices,
  payInvoice,
  type Invoice,
  type InvoiceStatus,
  type InvoiceType,
} from '../../lib/api'
import { matchesSearch } from '../../lib/search'

const inputClass =
  'mt-1 w-full rounded-md border border-border bg-surface-alt px-3 py-2 text-sm outline-none focus:border-navy-700'

function formatTzs(amount: number): string {
  return new Intl.NumberFormat('en-TZ', { maximumFractionDigits: 0 }).format(amount)
}

function PayForm({ invoice, onPaid }: { invoice: Invoice; onPaid: (updated: Invoice) => void }) {
  const [paidDate, setPaidDate] = useState(new Date().toISOString().slice(0, 10))
  const [paymentReference, setPaymentReference] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      const updated = await payInvoice(invoice.id, { paidDate, paymentReference })
      onPaid(updated)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to pay invoice')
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
        className={`${inputClass} w-36`}
      />
      <input
        placeholder="Reference"
        value={paymentReference}
        onChange={(e) => setPaymentReference(e.target.value)}
        className={`${inputClass} w-32`}
      />
      <Button type="submit" disabled={submitting}>
        {submitting ? 'Paying…' : 'Pay'}
      </Button>
      {error && <p className="text-xs font-medium text-red-600">{error}</p>}
    </form>
  )
}

export function InvoicesList() {
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [typeFilter, setTypeFilter] = useState<InvoiceType | ''>('')
  const [statusFilter, setStatusFilter] = useState<InvoiceStatus | ''>('unpaid')
  const [search, setSearch] = useState('')
  const [error, setError] = useState<string | null>(null)

  const filteredInvoices = useMemo(
    () => invoices.filter((inv) => matchesSearch(search, inv.invoiceNo, inv.sellerName, inv.appliedToInvoiceNo)),
    [invoices, search],
  )

  function load() {
    getInvoices({ type: typeFilter || undefined, status: statusFilter || undefined })
      .then(setInvoices)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load invoices'))
  }

  useEffect(load, [typeFilter, statusFilter])

  function handlePaid(updated: Invoice) {
    setInvoices((prev) => prev.map((i) => (i.id === updated.id ? updated : i)).filter((i) => !statusFilter || i.status === statusFilter))
  }

  return (
    <>
      <PageHeader
        title="Invoices"
        description="Prepayment and standard invoices raised against creditors - unsettled prepayments are the Bank's queue for review."
        action={
          <Link to="/reports/lsm-settlement" className="text-sm font-semibold text-navy-700 hover:text-gold-600">
            Over/underpayment report →
          </Link>
        }
      />

      <div className="mb-4 flex gap-3">
        <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as InvoiceType | '')} className={`${inputClass} mt-0 w-48`}>
          <option value="">All types</option>
          <option value="prepayment">Prepayment</option>
          <option value="standard">Standard</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as InvoiceStatus | '')}
          className={`${inputClass} mt-0 w-48`}
        >
          <option value="">All statuses</option>
          <option value="unpaid">Unpaid</option>
          <option value="paid">Paid</option>
        </select>
      </div>

      {error && <p className="mb-4 text-sm font-medium text-red-600">{error}</p>}

      <div className="mb-4">
        <SearchInput value={search} onChange={setSearch} placeholder="Search by invoice no. or seller…" />
      </div>

      <div className="overflow-x-auto rounded-md border border-border bg-surface shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-navy-900 text-white">
            <tr>
              <th className="px-4 py-3 font-medium">Invoice no.</th>
              <th className="px-4 py-3 font-medium">Seller</th>
              <th className="px-4 py-3 font-medium">Type</th>
              <th className="px-4 py-3 font-medium">Applied to</th>
              <th className="px-4 py-3 font-medium">Amount (TZS)</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium" />
            </tr>
          </thead>
          <tbody>
            {filteredInvoices.map((inv, i) => (
              <tr key={inv.id} className={i % 2 === 0 ? 'bg-surface' : 'bg-surface-alt'}>
                <td className="px-4 py-3 font-semibold text-navy-900">{inv.invoiceNo}</td>
                <td className="px-4 py-3 text-ink-muted">
                  <Link to={`/creditors/${inv.sellerId}`} className="hover:text-gold-600">
                    {inv.sellerName}
                  </Link>
                </td>
                <td className="px-4 py-3 text-ink-muted capitalize">{inv.invoiceType}</td>
                <td className="px-4 py-3 text-ink-muted">{inv.appliedToInvoiceNo ?? '—'}</td>
                <td className="px-4 py-3 text-ink-muted">{formatTzs(inv.amountTzs)}</td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${
                      inv.status === 'paid' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
                    }`}
                  >
                    {inv.status}
                  </span>
                </td>
                <td className="px-4 py-3">{inv.status === 'unpaid' && <PayForm invoice={inv} onPaid={handlePaid} />}</td>
              </tr>
            ))}
            {filteredInvoices.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-center text-ink-muted">
                  {invoices.length === 0 ? 'No invoices found.' : 'No invoices match your search.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  )
}
