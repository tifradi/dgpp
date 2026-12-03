import { Router } from 'express'
import type { Knex } from 'knex'
import { nextId } from '../lib/db.js'
import { postLedgerEntry } from '../lib/ledger.js'
import { db } from '../lib/knex.js'
import { requireApiKey } from '../middleware/requireApiKey.js'
import { requireAuth } from '../middleware/requireAuth.js'
import { requireRole } from '../middleware/requireRole.js'

const router = Router()

/**
 * Shared by goldPurchaseAgreements.ts (GPA settlement) and
 * lsmConsignments.ts (prepayment) - inserts one interface-table row for
 * an invoice that now needs cash disbursed, snapshotting the seller's
 * bank details at this moment rather than joining them live later.
 */
export async function createPaymentInstruction(
  trx: Knex.Transaction,
  input: {
    invoiceId: string
    sellerId: string
    amountTzs: number
    bankAccount: { bankName: string; branchName: string; accountNo: string; accountHolderName: string }
    /** Sent to iCBS as ORIGINATING_OFFICER / VERIFYING_OFFICER. */
    originatingUserId: string | null
    verifyingUserId: string | null
  },
): Promise<void> {
  await trx('payment_instructions').insert({
    id: nextId(),
    invoice_id: input.invoiceId,
    seller_id: input.sellerId,
    amount_tzs: input.amountTzs,
    bank_name: input.bankAccount.bankName,
    branch_name: input.bankAccount.branchName,
    account_no: input.bankAccount.accountNo,
    account_holder_name: input.bankAccount.accountHolderName,
    originating_user_id: input.originatingUserId,
    verifying_user_id: input.verifyingUserId,
    created_at: new Date(),
  })
}

interface PaymentInstructionRow {
  id: string
  invoice_id: string
  invoice_no: string
  invoice_type: 'prepayment' | 'standard'
  agreement_id: string | null
  agreement_no: string | null
  seller_id: string
  seller_name: string
  amount_tzs: string
  bank_name: string
  branch_name: string
  account_no: string
  account_holder_name: string
  status: 'pending' | 'completed' | 'failed'
  external_reference: string | null
  feedback_notes: string | null
  feedback_at: Date | null
  paid_date: string | null
  icbs_pushed_at: Date | null
  icbs_push_attempts: number
  icbs_last_error: string | null
  icbs_batch_no: number | string | null
  icbs_payment_id: number | string | null
  icbs_status: string | null
  icbs_status_description: string | null
  created_at: Date
}

function instructionsQuery() {
  return db<PaymentInstructionRow>('payment_instructions as pi')
    .join('invoices as i', 'pi.invoice_id', 'i.id')
    .leftJoin('gold_purchase_agreements as a', 'i.agreement_id', 'a.id')
    .join('sellers as s', 'pi.seller_id', 's.id')
    .select(
      'pi.*',
      'i.invoice_no',
      'i.invoice_type',
      'i.agreement_id',
      'a.agreement_no',
      's.name as seller_name',
    )
}

function toInstruction(row: PaymentInstructionRow) {
  return {
    id: row.id,
    invoiceId: row.invoice_id,
    invoiceNo: row.invoice_no,
    invoiceType: row.invoice_type,
    agreementId: row.agreement_id,
    agreementNo: row.agreement_no,
    sellerId: row.seller_id,
    sellerName: row.seller_name,
    amountTzs: Number(row.amount_tzs),
    bankName: row.bank_name,
    branchName: row.branch_name,
    accountNo: row.account_no,
    accountHolderName: row.account_holder_name,
    status: row.status,
    externalReference: row.external_reference,
    feedbackNotes: row.feedback_notes,
    feedbackAt: row.feedback_at,
    paidDate: row.paid_date,
    icbsPushedAt: row.icbs_pushed_at,
    icbsPushAttempts: Number(row.icbs_push_attempts ?? 0),
    icbsLastError: row.icbs_last_error,
    icbsBatchNo: row.icbs_batch_no == null ? null : Number(row.icbs_batch_no),
    icbsPaymentId: row.icbs_payment_id == null ? null : Number(row.icbs_payment_id),
    icbsStatus: row.icbs_status,
    icbsStatusDescription: row.icbs_status_description,
    createdAt: row.created_at,
  }
}

/** Staff view of the interface table - what's pending/completed/failed, without touching the external system. */
router.get('/', requireAuth, async (req, res) => {
  let query = instructionsQuery()
  if (req.query.status === 'pending' || req.query.status === 'completed' || req.query.status === 'failed') {
    query = query.where('pi.status', req.query.status)
  }
  if (typeof req.query.sellerId === 'string' && req.query.sellerId) {
    query = query.where('pi.seller_id', req.query.sellerId)
  }
  const rows = await query.orderBy('pi.created_at', 'desc')
  res.json(rows.map(toInstruction))
})

/** What the external payment system polls to know what to pay. */
router.get('/external/pending', requireApiKey('PAYMENT_SYSTEM_API_KEY'), async (_req, res) => {
  const rows = await instructionsQuery().where('pi.status', 'pending').orderBy('pi.created_at', 'asc')
  res.json(
    rows.map((r) => ({
      id: r.id,
      sellerName: r.seller_name,
      bankName: r.bank_name,
      branchName: r.branch_name,
      accountNo: r.account_no,
      accountHolderName: r.account_holder_name,
      amountTzs: Number(r.amount_tzs),
      invoiceNo: r.invoice_no,
      invoiceType: r.invoice_type,
      agreementNo: r.agreement_no,
    })),
  )
})

export interface PendingInstructionRow {
  id: string
  invoice_id: string
  seller_id: string
  amount_tzs: string
  status: string
}

/**
 * Shared by the external feedback endpoint and the temporary staff
 * "mark as paid" fallback. On "completed" this posts the DEBIT against
 * the instruction's own amount (never the linked invoice's full amount -
 * see the LSM top-up case in the migration/plan notes, where an
 * instruction can be less than its invoice's book value) and, for a GPA
 * settlement invoice, advances the agreement to payment_completed.
 * `source` only affects wording, so the ledger/feedback trail always
 * shows whether a payment was confirmed by the real integration or by a
 * staff member standing in for it.
 */
export async function applyPaymentInstructionFeedback(
  instruction: PendingInstructionRow,
  input: {
    status: 'completed' | 'failed'
    reference: string
    paidDate: string
    notes: string | null
    source: 'external system' | 'staff (manual fallback)' | 'iCBS'
  },
): Promise<void> {
  const now = new Date()

  await db.transaction(async (trx) => {
    // Only a still-pending instruction can take feedback: guards against the
    // iCBS sync and a staff "mark as paid" (or the external endpoint)
    // closing the same instruction at once and posting the DEBIT twice.
    const updated = await trx('payment_instructions').where({ id: instruction.id, status: 'pending' }).update({
      status: input.status,
      external_reference: input.reference,
      paid_date: input.status === 'completed' ? input.paidDate : null,
      feedback_notes: input.notes,
      feedback_at: now,
    })

    if (!updated || input.status !== 'completed') return

    const invoice = await trx('invoices').where({ id: instruction.invoice_id }).first()
    await trx('invoices').where({ id: instruction.invoice_id }).update({
      status: 'paid',
      paid_date: input.paidDate,
      payment_reference: input.reference,
    })
    await postLedgerEntry(trx, {
      sellerId: instruction.seller_id,
      transactionDate: input.paidDate,
      description: `${invoice.invoice_type === 'prepayment' ? 'Prepayment' : 'Settlement'} invoice ${invoice.invoice_no} paid via ${input.source} (ref ${input.reference})`,
      reference: invoice.invoice_no,
      amountDr: Number(instruction.amount_tzs),
      invoiceId: invoice.id,
    })

    if (invoice.invoice_type === 'standard' && invoice.agreement_id) {
      await trx('gold_purchase_agreements')
        .where({ id: invoice.agreement_id, stage: 'processing_payment' })
        .update({ stage: 'payment_completed', updated_at: now })
    }
  })
}

/** The external system reports the outcome of one instruction here. */
router.post('/external/:id/feedback', requireApiKey('PAYMENT_SYSTEM_API_KEY'), async (req, res) => {
  const instruction = await db('payment_instructions').where({ id: req.params.id }).first()
  if (!instruction) {
    res.status(404).json({ message: 'Payment instruction not found' })
    return
  }
  if (instruction.status !== 'pending') {
    res.status(409).json({ message: 'This payment instruction has already received feedback' })
    return
  }

  const { status, externalReference, paidDate, notes } = req.body ?? {}
  if (status !== 'completed' && status !== 'failed') {
    res.status(400).json({ message: 'status must be "completed" or "failed"' })
    return
  }
  if (typeof externalReference !== 'string' || !externalReference.trim()) {
    res.status(400).json({ message: 'externalReference is required' })
    return
  }
  const resolvedPaidDate =
    typeof paidDate === 'string' && paidDate.trim() && !Number.isNaN(Date.parse(paidDate))
      ? paidDate.trim()
      : new Date().toISOString().slice(0, 10)

  await applyPaymentInstructionFeedback(instruction, {
    status,
    reference: externalReference.trim(),
    paidDate: resolvedPaidDate,
    notes: typeof notes === 'string' && notes.trim() ? notes.trim() : null,
    source: 'external system',
  })

  const row = await instructionsQuery().where('pi.id', req.params.id).first()
  res.json(toInstruction(row as PaymentInstructionRow))
})

/**
 * Temporary staff-facing fallback for use until the external payment
 * system is actually connected - lets a Payments Officer or
 * Administrator confirm a payment by hand so an agreement doesn't sit
 * stuck in processing_payment. Only marks "completed" (a payment that
 * failed to go out is the external system's own determination to make,
 * not something staff should invent) - remove this route once the real
 * integration is live and every instruction is expected to be closed out
 * via /external/:id/feedback instead.
 */
router.post('/:id/mark-paid', requireAuth, requireRole('Payments Officer', 'Administrator'), async (req, res) => {
  const instruction = await db('payment_instructions').where({ id: req.params.id }).first()
  if (!instruction) {
    res.status(404).json({ message: 'Payment instruction not found' })
    return
  }
  if (instruction.status !== 'pending') {
    res.status(409).json({ message: 'This payment instruction has already received feedback' })
    return
  }
  // Once in iCBS, iCBS pays it and reports back - marking it paid by hand
  // too would record (and risk making) the payment twice.
  if (instruction.icbs_pushed_at) {
    res.status(409).json({ message: 'This payment has been sent to iCBS - its result will come from iCBS' })
    return
  }

  const { paidDate, paymentReference, notes } = req.body ?? {}
  if (typeof paidDate !== 'string' || !paidDate.trim() || Number.isNaN(Date.parse(paidDate))) {
    res.status(400).json({ message: 'A valid payment date is required' })
    return
  }
  if (typeof paymentReference !== 'string' || !paymentReference.trim()) {
    res.status(400).json({ message: 'A payment reference is required' })
    return
  }

  await applyPaymentInstructionFeedback(instruction, {
    status: 'completed',
    reference: paymentReference.trim(),
    paidDate: paidDate.trim(),
    notes: typeof notes === 'string' && notes.trim() ? notes.trim() : null,
    source: 'staff (manual fallback)',
  })

  const row = await instructionsQuery().where('pi.id', req.params.id).first()
  res.json(toInstruction(row as PaymentInstructionRow))
})

export default router
