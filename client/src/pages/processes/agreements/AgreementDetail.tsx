import { useEffect, useState, type FormEvent } from 'react'
import { useParams } from 'react-router-dom'
import { StageBadge } from '../../../components/process/StageBadge'
import { StageTracker } from '../../../components/process/StageTracker'
import { Button } from '../../../components/ui/Button'
import { PageHeader } from '../../../components/ui/PageHeader'
import { advanceAgreementStage, getGoldPurchaseAgreement, payAgreement, type GoldPurchaseAgreement } from '../../../lib/api'

const inputClass =
  'mt-1 w-full rounded-md border border-border bg-surface-alt px-3 py-2 text-sm outline-none focus:border-navy-700'
const labelClass = 'text-sm font-medium text-ink'

function formatTzs(amount: number): string {
  return new Intl.NumberFormat('en-TZ', { maximumFractionDigits: 0 }).format(amount)
}

function PaySellerForm({
  agreement,
  onPaid,
}: {
  agreement: GoldPurchaseAgreement
  onPaid: (updated: GoldPurchaseAgreement) => void
}) {
  const [amountTzs, setAmountTzs] = useState(agreement.totalValueTzs?.toString() ?? '')
  const [paidDate, setPaidDate] = useState(new Date().toISOString().slice(0, 10))
  const [paymentReference, setPaymentReference] = useState('')
  const [paidBy, setPaidBy] = useState('')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      const updated = await payAgreement(agreement.id, { amountTzs, paidDate, paymentReference, paidBy, notes })
      onPaid(updated)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record payment')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-6 rounded-md border border-gold-500 bg-gold-100 p-4">
      <h3 className="text-sm font-semibold text-navy-900">Pay seller</h3>
      <p className="mt-1 text-xs text-ink-muted">
        Records the actual payment made to {agreement.sellerName} and completes this agreement.
      </p>
      <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="amountTzs" className={labelClass}>
            Amount (TZS)
          </label>
          <input
            id="amountTzs"
            type="number"
            step="0.01"
            min="0"
            value={amountTzs}
            onChange={(e) => setAmountTzs(e.target.value)}
            required
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="paidDate" className={labelClass}>
            Payment date
          </label>
          <input
            id="paidDate"
            type="date"
            value={paidDate}
            onChange={(e) => setPaidDate(e.target.value)}
            required
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="paymentReference" className={labelClass}>
            Payment reference
          </label>
          <input
            id="paymentReference"
            value={paymentReference}
            onChange={(e) => setPaymentReference(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="paidBy" className={labelClass}>
            Paid by
          </label>
          <input id="paidBy" value={paidBy} onChange={(e) => setPaidBy(e.target.value)} className={inputClass} />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="notes" className={labelClass}>
            Notes
          </label>
          <input id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} className={inputClass} />
        </div>
      </div>

      {error && <p className="mt-3 text-sm font-medium text-red-600">{error}</p>}

      <Button type="submit" disabled={submitting} className="mt-4">
        {submitting ? 'Paying…' : 'Pay seller'}
      </Button>
    </form>
  )
}

export function AgreementDetail() {
  const { id } = useParams<{ id: string }>()
  const [agreement, setAgreement] = useState<GoldPurchaseAgreement | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [advancing, setAdvancing] = useState(false)

  function load() {
    if (!id) return
    getGoldPurchaseAgreement(id)
      .then(setAgreement)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load agreement'))
  }

  useEffect(load, [id])

  async function handleAdvance() {
    if (!id) return
    setAdvancing(true)
    setError(null)
    try {
      const updated = await advanceAgreementStage(id)
      setAgreement(updated)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to advance stage')
    } finally {
      setAdvancing(false)
    }
  }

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
        <h2 className="mb-5 text-sm font-semibold uppercase tracking-wide text-ink-muted">Progress</h2>
        <StageTracker stage={agreement.stage} />

        {agreement.stage === 'payment_completed' && agreement.payment && (
          <div className="mt-6 rounded-md bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
            {agreement.sellerName}'s account has been credited TZS {formatTzs(agreement.payment.amountTzs)} on{' '}
            {agreement.payment.paidDate}
            {agreement.payment.paymentReference && <> (ref. {agreement.payment.paymentReference})</>}.
          </div>
        )}

        {agreement.stage !== 'processing_payment' && agreement.stage !== 'payment_completed' && (
          <div className="mt-6 rounded-md border border-dashed border-gold-500 bg-gold-100 px-4 py-3 text-xs text-navy-900">
            <strong>Demo action</strong> - in production, this stage advances automatically once
            Bank of Tanzania staff verify the agreement. This button stands in for that until those
            integrations are connected.
            <div className="mt-2">
              <Button variant="ghost" onClick={handleAdvance} disabled={advancing}>
                {advancing ? 'Advancing…' : 'Advance to next stage →'}
              </Button>
            </div>
          </div>
        )}

        {agreement.stage === 'processing_payment' && (
          <PaySellerForm agreement={agreement} onPaid={setAgreement} />
        )}

        {error && <p className="mt-4 text-sm font-medium text-red-600">{error}</p>}
      </div>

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
            {agreement.payment && (
              <>
                <dt className="text-ink-muted">Paid by</dt>
                <dd className="text-right font-medium text-navy-900">{agreement.payment.paidBy ?? '—'}</dd>
              </>
            )}
          </dl>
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
