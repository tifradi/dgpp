import { useEffect, useState, type FormEvent } from 'react'
import { useParams } from 'react-router-dom'
import { StageBadge } from '../../../components/process/StageBadge'
import { StageTracker } from '../../../components/process/StageTracker'
import { Button } from '../../../components/ui/Button'
import { PageHeader } from '../../../components/ui/PageHeader'
import { useAuth } from '../../../context/AuthContext'
import {
  approveAgreementStep,
  downloadAgreementAttachment,
  getGoldPurchaseAgreement,
  uploadAgreementAttachment,
  type AgreementApproval,
  type ApprovalStep,
  type GoldPurchaseAgreement,
} from '../../../lib/api'

const inputClass =
  'mt-1 w-full rounded-md border border-border bg-surface-alt px-3 py-2 text-sm outline-none focus:border-navy-700'
const labelClass = 'text-sm font-medium text-ink'

function formatTzs(amount: number): string {
  return new Intl.NumberFormat('en-TZ', { maximumFractionDigits: 0 }).format(amount)
}

/**
 * Shown to a verifier reviewing an LSM agreement before it's settled, so
 * approving it isn't the first time they learn this seller already
 * received a 95% prepayment for the same consignment - and what's left
 * to actually pay on top of it.
 */
function PrepaymentContextBanner({ context }: { context: NonNullable<GoldPurchaseAgreement['prepaymentContext']> }) {
  const owing = context.amountOwingTzs
  return (
    <div className="mb-8 rounded-md border border-dashed border-gold-500 bg-gold-100 px-4 py-3 text-sm text-navy-900">
      <p className="font-semibold">This is a top-up against an already-raised prepayment</p>
      <p className="mt-1">
        A 95% prepayment (invoice <strong>{context.invoiceNo}</strong>, TZS {formatTzs(context.amountTzs)}) was
        already raised for this seller's consignment
        {context.paid ? (
          <>
            {' '}
            and has <strong>already been paid</strong>
            {context.paidDate && <> on {context.paidDate}</>}.
          </>
        ) : (
          <> and is still awaiting payment.</>
        )}{' '}
        Approving this agreement applies its confirmed value against that prepayment.
      </p>
      <p className="mt-2">
        {owing === null ? (
          'Amount still owing cannot be computed yet - the confirmed total value is missing.'
        ) : owing > 0 ? (
          <>
            Amount still owing on top of the prepayment: <strong>TZS {formatTzs(owing)}</strong>.
          </>
        ) : owing < 0 ? (
          <>
            The prepayment exceeds the confirmed value by <strong>TZS {formatTzs(Math.abs(owing))}</strong> - an
            overpayment, not a further payment. See the LSM over/under-payment report.
          </>
        ) : (
          'The prepayment exactly covers the confirmed value - nothing further will be owed.'
        )}
      </p>
    </div>
  )
}

const APPROVAL_ORDER: ApprovalStep[] = ['gfo', 'verifier1', 'final']

function stepLabel(approval: AgreementApproval): string {
  if (approval.step === 'gfo') return 'GFO verification'
  if (approval.step === 'verifier1') return 'Verifier1 review'
  return `Final approval — ${approval.requiredRole}`
}

function ApprovalChain({
  agreement,
  onApproved,
}: {
  agreement: GoldPurchaseAgreement
  onApproved: (updated: GoldPurchaseAgreement) => void
}) {
  const { user } = useAuth()
  const [actingStep, setActingStep] = useState<ApprovalStep | null>(null)
  const [notes, setNotes] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const byStep = new Map(agreement.approvals.map((a) => [a.step, a]))
  const nextStep = APPROVAL_ORDER.find((step) => !byStep.get(step)?.approvedAt) ?? null

  async function handleApprove(step: ApprovalStep) {
    setSubmitting(true)
    setError(null)
    try {
      const updated = await approveAgreementStep(agreement.id, step, notes)
      onApproved(updated)
      setActingStep(null)
      setNotes('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record approval')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mb-8 rounded-md border border-border bg-surface p-6 shadow-sm">
      <h2 className="mb-5 text-sm font-semibold uppercase tracking-wide text-ink-muted">
        Payment approval chain
      </h2>
      <ul className="flex flex-col gap-4">
        {APPROVAL_ORDER.map((step) => {
          const approval = byStep.get(step)
          if (!approval) return null
          const approved = Boolean(approval.approvedAt)
          const canAct = !approved && step === nextStep && (user?.roles ?? []).includes(approval.requiredRole)

          return (
            <li key={step} className="rounded-md border border-border p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-navy-900">{stepLabel(approval)}</p>
                  <p className="text-xs text-ink-muted">Requires: {approval.requiredRole}</p>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                    approved ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
                  }`}
                >
                  {approved ? 'Approved' : 'Pending'}
                </span>
              </div>

              {approved && (
                <p className="mt-2 text-xs text-ink-muted">
                  {approval.approvedByName ? `Approved by ${approval.approvedByName}` : 'Approved'}
                  {approval.approvedAt && ` on ${new Date(approval.approvedAt).toLocaleString()}`}
                  {approval.notes && <> — {approval.notes}</>}
                </p>
              )}

              {canAct && actingStep !== step && (
                <div className="mt-3">
                  <Button variant="ghost" onClick={() => setActingStep(step)}>
                    Approve →
                  </Button>
                </div>
              )}

              {canAct && actingStep === step && (
                <div className="mt-3 flex items-end gap-3">
                  <div className="flex-1">
                    <label className={labelClass}>Notes (optional)</label>
                    <input value={notes} onChange={(e) => setNotes(e.target.value)} className={inputClass} />
                  </div>
                  <Button onClick={() => handleApprove(step)} disabled={submitting}>
                    {submitting ? 'Approving…' : 'Confirm approval'}
                  </Button>
                </div>
              )}
            </li>
          )
        })}
      </ul>
      {error && <p className="mt-4 text-sm font-medium text-red-600">{error}</p>}
    </div>
  )
}

function AttachmentPanel({
  agreement,
  onUploaded,
}: {
  agreement: GoldPurchaseAgreement
  onUploaded: (updated: GoldPurchaseAgreement) => void
}) {
  const [file, setFile] = useState<File | null>(null)
  const [replacing, setReplacing] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleUpload(e: FormEvent) {
    e.preventDefault()
    if (!file) return
    setUploading(true)
    setError(null)
    try {
      const updated = await uploadAgreementAttachment(agreement.id, file)
      onUploaded(updated)
      setFile(null)
      setReplacing(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload attachment')
    } finally {
      setUploading(false)
    }
  }

  async function handleDownload() {
    if (!agreement.attachmentFileName) return
    setDownloading(true)
    setError(null)
    try {
      await downloadAgreementAttachment(agreement.id, agreement.attachmentFileName)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to download attachment')
    } finally {
      setDownloading(false)
    }
  }

  const showForm = !agreement.attachmentFileName || replacing

  return (
    <div className="mb-8 rounded-md border border-border bg-surface p-6 shadow-sm">
      <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-ink-muted">Attachment</h2>

      {agreement.attachmentFileName && !replacing && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-navy-900">
            Signed copy on file: <span className="font-medium">{agreement.attachmentFileName}</span>
          </p>
          <div className="flex gap-3">
            <Button variant="ghost" onClick={handleDownload} disabled={downloading}>
              {downloading ? 'Downloading…' : 'Download'}
            </Button>
            <button
              type="button"
              onClick={() => setReplacing(true)}
              className="text-sm font-semibold text-navy-700 hover:text-gold-600"
            >
              Replace
            </button>
          </div>
        </div>
      )}

      {showForm && (
        <form onSubmit={handleUpload} className="flex items-end gap-3">
          <div className="flex-1">
            <label className="text-sm font-medium text-ink">
              {agreement.attachmentFileName ? 'Upload a replacement' : 'Upload a scanned/signed copy'}
            </label>
            <input
              type="file"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="mt-1 w-full text-sm"
            />
          </div>
          <Button type="submit" disabled={!file || uploading}>
            {uploading ? 'Uploading…' : 'Upload'}
          </Button>
          {replacing && (
            <button
              type="button"
              onClick={() => setReplacing(false)}
              className="text-sm font-semibold text-ink-muted"
            >
              Cancel
            </button>
          )}
        </form>
      )}

      {error && <p className="mt-3 text-sm font-medium text-red-600">{error}</p>}
    </div>
  )
}

export function AgreementDetail() {
  const { id } = useParams<{ id: string }>()
  const [agreement, setAgreement] = useState<GoldPurchaseAgreement | null>(null)
  const [error, setError] = useState<string | null>(null)

  function load() {
    if (!id) return
    getGoldPurchaseAgreement(id)
      .then(setAgreement)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load agreement'))
  }

  useEffect(load, [id])

  if (error && !agreement) {
    return <p className="text-sm font-medium text-red-600">{error}</p>
  }
  if (!agreement) {
    return <p className="text-sm text-ink-muted">Loading…</p>
  }

  return (
    <>
      <PageHeader
        title={agreement.agreementNo}
        description={`${agreement.sellerName} · ${agreement.batchRef} · ${agreement.refineryName}`}
        action={<StageBadge stage={agreement.stage} />}
      />

      <div className="mb-8 rounded-md border border-border bg-surface p-6 shadow-sm">
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-ink-muted">Documents</h2>
        <p className="mb-4 text-sm text-ink-muted">
          Generated from the current agreement data - open any of these any time, they always reflect the latest
          fields.
        </p>
        <div className="flex flex-wrap gap-3">
          <a
            href={`/processes/agreements/${agreement.id}/print/gpa`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center gap-2 rounded-sm border border-navy-800 px-4 py-2 text-sm font-semibold text-navy-800 transition-colors hover:bg-navy-800 hover:text-white"
          >
            Gold Purchase Agreement
          </a>
          <a
            href={`/processes/agreements/${agreement.id}/print/receipts`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center gap-2 rounded-sm border border-navy-800 px-4 py-2 text-sm font-semibold text-navy-800 transition-colors hover:bg-navy-800 hover:text-white"
          >
            Receiving &amp; Assay Receipts
          </a>
          <a
            href={`/processes/agreements/${agreement.id}/print/permits`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center gap-2 rounded-sm border border-navy-800 px-4 py-2 text-sm font-semibold text-navy-800 transition-colors hover:bg-navy-800 hover:text-white"
          >
            Transportation Permits
          </a>
        </div>
      </div>

      <div className="mb-8 rounded-md border border-border bg-surface p-6 shadow-sm">
        <h2 className="mb-5 text-sm font-semibold uppercase tracking-wide text-ink-muted">Progress</h2>
        <StageTracker stage={agreement.stage} />

        {agreement.stage === 'payment_completed' && (
          <div className="mt-6 rounded-md bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
            {agreement.payment ? (
              <>
                {agreement.sellerName}'s account has been credited TZS {formatTzs(agreement.payment.amountTzs)} on{' '}
                {agreement.payment.paidDate}
                {agreement.payment.paymentReference && <> (ref. {agreement.payment.paymentReference})</>}.
              </>
            ) : agreement.settlementInvoice?.paymentInstruction ? (
              <>
                {agreement.sellerName}'s account has been debited via the external payment system
                {agreement.settlementInvoice.paymentInstruction.paidDate && (
                  <> on {agreement.settlementInvoice.paymentInstruction.paidDate}</>
                )}
                {agreement.settlementInvoice.paymentInstruction.externalReference && (
                  <> (ref. {agreement.settlementInvoice.paymentInstruction.externalReference})</>
                )}
                .
              </>
            ) : (
              <>Settlement complete - no further payment was owed after the prepayment already made.</>
            )}
          </div>
        )}

        {error && <p className="mt-4 text-sm font-medium text-red-600">{error}</p>}
      </div>

      <AttachmentPanel agreement={agreement} onUploaded={setAgreement} />

      {agreement.prepaymentContext && <PrepaymentContextBanner context={agreement.prepaymentContext} />}

      <ApprovalChain agreement={agreement} onApproved={setAgreement} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-md border border-border bg-surface p-6 shadow-sm">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-ink-muted">
            Minerals valuation
          </h2>
          <dl className="grid grid-cols-2 gap-y-3 text-sm">
            <dt className="text-ink-muted">Fine weight</dt>
            <dd className="text-right font-medium text-navy-900">{agreement.fineWeightGrams.toLocaleString()} g</dd>
            <dt className="text-ink-muted">Purity</dt>
            <dd className="text-right font-medium text-navy-900">{agreement.purityPercent}%</dd>
            <dt className="text-ink-muted">Total value</dt>
            <dd className="text-right font-medium text-navy-900">
              {agreement.totalValueTzs === null ? '—' : `TZS ${formatTzs(agreement.totalValueTzs)}`}
            </dd>
            <dt className="text-ink-muted">In words</dt>
            <dd className="text-right font-medium text-navy-900">{agreement.totalValueWords ?? '—'}</dd>
            <dt className="text-ink-muted">To region</dt>
            <dd className="text-right font-medium text-navy-900">{agreement.toRegion ?? '—'}</dd>
          </dl>
        </div>

        <div className="rounded-md border border-border bg-surface p-6 shadow-sm">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-ink-muted">Payment account</h2>
          <dl className="grid grid-cols-2 gap-y-3 text-sm">
            <dt className="text-ink-muted">Bank</dt>
            <dd className="text-right font-medium text-navy-900">{agreement.bankAccount.bankName}</dd>
            <dt className="text-ink-muted">Branch</dt>
            <dd className="text-right font-medium text-navy-900">{agreement.bankAccount.branchName}</dd>
            <dt className="text-ink-muted">Account no.</dt>
            <dd className="text-right font-medium text-navy-900">{agreement.bankAccount.accountNo}</dd>
          </dl>
        </div>

        <div className="rounded-md border border-border bg-surface p-6 shadow-sm">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-ink-muted">Settlement</h2>
          {!agreement.settlementInvoice ? (
            <p className="text-sm text-ink-muted">
              Not yet raised - happens automatically once final approval completes.
            </p>
          ) : (
            <dl className="grid grid-cols-2 gap-y-3 text-sm">
              <dt className="text-ink-muted">Settlement invoice</dt>
              <dd className="text-right font-medium text-navy-900">{agreement.settlementInvoice.invoiceNo}</dd>
              <dt className="text-ink-muted">Amount</dt>
              <dd className="text-right font-medium text-navy-900">
                TZS {formatTzs(agreement.settlementInvoice.amountTzs)}
              </dd>
              <dt className="text-ink-muted">Invoice status</dt>
              <dd className="text-right font-medium capitalize text-navy-900">{agreement.settlementInvoice.status}</dd>
              {agreement.settlementInvoice.paymentInstruction ? (
                <>
                  <dt className="text-ink-muted">Payment instruction</dt>
                  <dd className="text-right font-medium capitalize text-navy-900">
                    {agreement.settlementInvoice.paymentInstruction.status}
                  </dd>
                  {agreement.settlementInvoice.paymentInstruction.externalReference && (
                    <>
                      <dt className="text-ink-muted">External reference</dt>
                      <dd className="text-right font-medium text-navy-900">
                        {agreement.settlementInvoice.paymentInstruction.externalReference}
                      </dd>
                    </>
                  )}
                  {agreement.settlementInvoice.paymentInstruction.paidDate && (
                    <>
                      <dt className="text-ink-muted">Paid date</dt>
                      <dd className="text-right font-medium text-navy-900">
                        {agreement.settlementInvoice.paymentInstruction.paidDate}
                      </dd>
                    </>
                  )}
                </>
              ) : (
                <>
                  <dt className="text-ink-muted">Payment instruction</dt>
                  <dd className="text-right font-medium text-navy-900">
                    None needed - fully covered by the prepayment already made.
                  </dd>
                </>
              )}
            </dl>
          )}
        </div>

        <div className="rounded-md border border-border bg-surface p-6 shadow-sm">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-ink-muted">Sign-offs</h2>
          <dl className="grid grid-cols-2 gap-y-3 text-sm">
            <dt className="text-ink-muted">Seller declaration</dt>
            <dd className="text-right font-medium text-navy-900">{agreement.declarationDate ?? '—'}</dd>
            <dt className="text-ink-muted">Government witness</dt>
            <dd className="text-right font-medium text-navy-900">
              {agreement.governmentWitnessName ?? '—'}
              {agreement.governmentWitnessPosition ? ` (${agreement.governmentWitnessPosition})` : ''}
            </dd>
            <dt className="text-ink-muted">Witness date</dt>
            <dd className="text-right font-medium text-navy-900">{agreement.governmentWitnessDate ?? '—'}</dd>
            <dt className="text-ink-muted">Refinery acknowledgement</dt>
            <dd className="text-right font-medium text-navy-900">{agreement.refineryAckDate ?? '—'}</dd>
          </dl>
        </div>

        <div className="rounded-md border border-border bg-surface p-6 shadow-sm">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-ink-muted">
            For official use by Bank of Tanzania
          </h2>
          <dl className="grid grid-cols-2 gap-y-3 text-sm">
            <dt className="text-ink-muted">Designated officer</dt>
            <dd className="text-right font-medium text-navy-900">
              {agreement.bankOfficialName ?? '—'}
              {agreement.bankOfficialPosition ? ` (${agreement.bankOfficialPosition})` : ''}
            </dd>
            <dt className="text-ink-muted">Date</dt>
            <dd className="text-right font-medium text-navy-900">{agreement.bankOfficialDate ?? '—'}</dd>
          </dl>
        </div>
      </div>
    </>
  )
}
