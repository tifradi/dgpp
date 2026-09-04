import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { StageBadge } from '../../components/process/StageBadge'
import { Drawer } from '../../components/ui/Drawer'
import { getInvoice, type InvoiceDetail, type PaymentInstructionStatus } from '../../lib/api'

const PAYMENT_INSTRUCTION_STYLES: Record<PaymentInstructionStatus, string> = {
  pending: 'bg-amber-100 text-amber-700',
  completed: 'bg-emerald-100 text-emerald-700',
  failed: 'bg-red-100 text-red-700',
}

function formatTzs(amount: number): string {
  return new Intl.NumberFormat('en-TZ', { maximumFractionDigits: 0 }).format(amount)
}

export function InvoiceDrawer({ invoiceId, onClose }: { invoiceId: string | null; onClose: () => void }) {
  const [invoice, setInvoice] = useState<InvoiceDetail | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!invoiceId) {
      setInvoice(null)
      return
    }
    setError(null)
    getInvoice(invoiceId)
      .then(setInvoice)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load invoice'))
  }, [invoiceId])

  return (
    <Drawer open={invoiceId !== null} onClose={onClose} title={invoice ? invoice.invoiceNo : 'Invoice'}>
      {error && <p className="mb-4 text-sm font-medium text-red-600">{error}</p>}
      {!invoice && !error && <p className="text-sm text-ink-muted">Loading…</p>}
      {invoice && (
        <div className="flex flex-col gap-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-lg font-semibold text-navy-900">{invoice.invoiceNo}</p>
              <p className="text-sm text-ink-muted">
                {invoice.sellerName} &middot; <span className="capitalize">{invoice.invoiceType}</span>
              </p>
            </div>
            <span
              className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${
                invoice.status === 'paid' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
              }`}
            >
              {invoice.status}
            </span>
          </div>

          <div className="rounded-md border border-border bg-surface p-4 shadow-sm">
            <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink-muted">Invoice</h3>
            <dl className="grid grid-cols-2 gap-y-3 text-sm">
              <dt className="text-ink-muted">Amount</dt>
              <dd className="text-right font-medium text-navy-900">TZS {formatTzs(invoice.amountTzs)}</dd>
              <dt className="text-ink-muted">Raised</dt>
              <dd className="text-right font-medium text-navy-900">
                {new Date(invoice.createdAt).toLocaleDateString()}
              </dd>
              {invoice.status === 'paid' && (
                <>
                  <dt className="text-ink-muted">Paid date</dt>
                  <dd className="text-right font-medium text-navy-900">{invoice.paidDate ?? '—'}</dd>
                  <dt className="text-ink-muted">Payment reference</dt>
                  <dd className="text-right font-medium text-navy-900">{invoice.paymentReference ?? '—'}</dd>
                </>
              )}
            </dl>
          </div>

          {invoice.consignment && (
            <div className="rounded-md border border-border bg-surface p-4 shadow-sm">
              <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink-muted">
                Made up of - LSM consignment
              </h3>
              <dl className="grid grid-cols-2 gap-y-3 text-sm">
                <dt className="text-ink-muted">Permit</dt>
                <dd className="text-right font-medium text-navy-900">{invoice.consignment.permitNo}</dd>
                <dt className="text-ink-muted">Item</dt>
                <dd className="text-right font-medium text-navy-900">{invoice.consignment.mineralTypeName}</dd>
                <dt className="text-ink-muted">Weight</dt>
                <dd className="text-right font-medium text-navy-900">
                  {invoice.consignment.weightGrams.toLocaleString()} g
                </dd>
                <dt className="text-ink-muted">Price/g</dt>
                <dd className="text-right font-medium text-navy-900">
                  TZS {formatTzs(invoice.consignment.pricePerGramTzs)}
                </dd>
                <dt className="text-ink-muted">Declared value</dt>
                <dd className="text-right font-medium text-navy-900">
                  TZS {formatTzs(invoice.consignment.totalValueTzs)}
                </dd>
                <dt className="text-ink-muted">Prepayment rate</dt>
                <dd className="text-right font-medium text-navy-900">
                  95% ({((invoice.amountTzs / invoice.consignment.totalValueTzs) * 100).toFixed(1)}% applied here)
                </dd>
              </dl>
            </div>
          )}

          {invoice.agreement && (
            <div className="rounded-md border border-border bg-surface p-4 shadow-sm">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-semibold uppercase tracking-wide text-ink-muted">
                  Made up of - Gold Purchase Agreement
                </h3>
                <StageBadge stage={invoice.agreement.stage} />
              </div>
              <dl className="grid grid-cols-2 gap-y-3 text-sm">
                <dt className="text-ink-muted">Agreement no.</dt>
                <dd className="text-right font-medium text-navy-900">
                  <Link
                    to={`/processes/agreements/${invoice.agreement.id}`}
                    className="text-navy-700 hover:text-gold-600"
                  >
                    {invoice.agreement.agreementNo}
                  </Link>
                </dd>
                <dt className="text-ink-muted">Fine weight</dt>
                <dd className="text-right font-medium text-navy-900">
                  {invoice.agreement.fineWeightGrams.toLocaleString()} g
                </dd>
                <dt className="text-ink-muted">Purity</dt>
                <dd className="text-right font-medium text-navy-900">{invoice.agreement.purityPercent}%</dd>
                <dt className="text-ink-muted">Confirmed value</dt>
                <dd className="text-right font-medium text-navy-900">
                  {invoice.agreement.totalValueTzs === null ? '—' : `TZS ${formatTzs(invoice.agreement.totalValueTzs)}`}
                </dd>
              </dl>
            </div>
          )}

          {invoice.appliedToInvoice && (
            <div className="rounded-md border border-border bg-surface p-4 shadow-sm">
              <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink-muted">
                Applied against - {invoice.appliedToInvoice.invoiceType} invoice
              </h3>
              <dl className="grid grid-cols-2 gap-y-3 text-sm">
                <dt className="text-ink-muted">Invoice no.</dt>
                <dd className="text-right font-medium text-navy-900">{invoice.appliedToInvoice.invoiceNo}</dd>
                <dt className="text-ink-muted">Amount</dt>
                <dd className="text-right font-medium text-navy-900">
                  TZS {formatTzs(invoice.appliedToInvoice.amountTzs)}
                </dd>
                <dt className="text-ink-muted">Status</dt>
                <dd className="text-right font-medium capitalize text-navy-900">{invoice.appliedToInvoice.status}</dd>
              </dl>
            </div>
          )}

          {invoice.appliedByInvoice && (
            <div className="rounded-md border border-border bg-surface p-4 shadow-sm">
              <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink-muted">
                Later applied against - {invoice.appliedByInvoice.invoiceType} invoice
              </h3>
              <dl className="grid grid-cols-2 gap-y-3 text-sm">
                <dt className="text-ink-muted">Invoice no.</dt>
                <dd className="text-right font-medium text-navy-900">{invoice.appliedByInvoice.invoiceNo}</dd>
                <dt className="text-ink-muted">Amount</dt>
                <dd className="text-right font-medium text-navy-900">
                  TZS {formatTzs(invoice.appliedByInvoice.amountTzs)}
                </dd>
                <dt className="text-ink-muted">Status</dt>
                <dd className="text-right font-medium capitalize text-navy-900">{invoice.appliedByInvoice.status}</dd>
              </dl>
            </div>
          )}

          <div className="rounded-md border border-border bg-surface p-4 shadow-sm">
            <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink-muted">Payment instruction</h3>
            {!invoice.paymentInstruction ? (
              <p className="text-sm text-ink-muted">
                None yet - a payment instruction is created automatically once this invoice needs cash disbursed.
              </p>
            ) : (
              <dl className="grid grid-cols-2 gap-y-3 text-sm">
                <dt className="text-ink-muted">Status</dt>
                <dd className="text-right">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${
                      PAYMENT_INSTRUCTION_STYLES[invoice.paymentInstruction.status]
                    }`}
                  >
                    {invoice.paymentInstruction.status}
                  </span>
                </dd>
                <dt className="text-ink-muted">Amount to disburse</dt>
                <dd className="text-right font-medium text-navy-900">
                  TZS {formatTzs(invoice.paymentInstruction.amountTzs)}
                </dd>
                <dt className="text-ink-muted">Bank account</dt>
                <dd className="text-right font-medium text-navy-900">
                  {invoice.paymentInstruction.bankName} ({invoice.paymentInstruction.branchName}) &middot;{' '}
                  {invoice.paymentInstruction.accountNo}
                </dd>
                {invoice.paymentInstruction.externalReference && (
                  <>
                    <dt className="text-ink-muted">External reference</dt>
                    <dd className="text-right font-medium text-navy-900">
                      {invoice.paymentInstruction.externalReference}
                    </dd>
                  </>
                )}
                {invoice.paymentInstruction.paidDate && (
                  <>
                    <dt className="text-ink-muted">Paid date</dt>
                    <dd className="text-right font-medium text-navy-900">{invoice.paymentInstruction.paidDate}</dd>
                  </>
                )}
              </dl>
            )}
          </div>

          <Link
            to="/payment-instructions"
            className="text-sm font-semibold text-navy-700 hover:text-gold-600"
          >
            View in Payment Instructions &rarr;
          </Link>
        </div>
      )}
    </Drawer>
  )
}
