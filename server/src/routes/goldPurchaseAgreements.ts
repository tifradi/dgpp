import fs from 'node:fs'
import path from 'node:path'
import { Router } from 'express'
import type { Knex } from 'knex'
import multer from 'multer'
import { nextId } from '../lib/db.js'
import { postLedgerEntry } from '../lib/ledger.js'
import { bulkInsert } from '../lib/bulkInsert.js'
import { db } from '../lib/knex.js'
import { createPaymentInstruction } from './paymentInstructions.js'
import { permitsQuery, toPermit } from './transportationPermits.js'
import { sellersQuery, toSeller } from './sellers.js'

const router = Router()

const uploadsDir = path.join(process.cwd(), 'uploads')
fs.mkdirSync(uploadsDir, { recursive: true })
const upload = multer({ dest: uploadsDir, limits: { fileSize: 10 * 1024 * 1024 } })

const APPROVAL_STEPS = ['gfo', 'verifier1', 'final'] as const
type ApprovalStep = (typeof APPROVAL_STEPS)[number]

const VERIFIER2_MAX = 5_000_000_000
const VERIFIER3_MAX = 10_000_000_000

function requiredFinalRole(totalValueTzs: number): string {
  if (totalValueTzs <= VERIFIER2_MAX) return 'Verifier2'
  if (totalValueTzs <= VERIFIER3_MAX) return 'Verifier3'
  return 'Deputy Governor EFP'
}

interface ApprovalRow {
  id: string
  agreement_id: string
  step: ApprovalStep
  required_role: string
  approved_by_user_id: string | null
  approved_by_name: string | null
  approved_at: Date | null
  notes: string | null
}

function toApproval(row: ApprovalRow) {
  return {
    id: row.id,
    step: row.step,
    requiredRole: row.required_role,
    approvedByUserId: row.approved_by_user_id,
    approvedByName: row.approved_by_name,
    approvedAt: row.approved_at,
    notes: row.notes,
  }
}

/** Batched: one query for all agreements' approval rows, grouped by agreement_id. */
async function getApprovalsByAgreement(agreementIds: string[]): Promise<Map<string, ReturnType<typeof toApproval>[]>> {
  if (agreementIds.length === 0) return new Map()
  const rows = await db<ApprovalRow>('agreement_approvals as ap')
    .leftJoin('users as u', 'ap.approved_by_user_id', 'u.id')
    .whereIn('ap.agreement_id', agreementIds)
    .select('ap.*', 'u.name as approved_by_name')
    .orderBy('ap.created_at', 'asc')

  const map = new Map<string, ReturnType<typeof toApproval>[]>()
  for (const row of rows) {
    const list = map.get(row.agreement_id) ?? []
    list.push(toApproval(row))
    map.set(row.agreement_id, list)
  }
  return map
}

interface AgreementRow {
  id: string
  agreement_no: string
  result_id: string
  seller_id: string
  seller_name: string
  seller_type: 'ASM' | 'LSM'
  seller_bank_account_id: string
  bank_name: string
  branch_name: string
  account_no: string
  account_holder_name: string
  to_region: string | null
  total_value_words: string | null
  declaration_date: string | null
  government_witness_name: string | null
  government_witness_position: string | null
  government_witness_date: string | null
  refinery_ack_date: string | null
  bank_official_name: string | null
  bank_official_position: string | null
  bank_official_date: string | null
  attachment_file_name: string | null
  attachment_stored_name: string | null
  stage: string
  created_at: Date
  updated_at: Date
  fine_weight_grams: string
  purity_percent: string
  total_value_tzs: string | null
  batch_id: string
  batch_ref: string
  refinery_name: string
  payment_id: string | null
  payment_amount_tzs: string | null
  payment_paid_date: string | null
  payment_reference: string | null
  payment_paid_by: string | null
  settlement_invoice_id: string | null
  settlement_invoice_no: string | null
  settlement_amount_tzs: string | null
  settlement_status: string | null
  settlement_instruction_status: string | null
  settlement_external_reference: string | null
  settlement_paid_date: string | null
}

function agreementsQuery() {
  return db<AgreementRow>('gold_purchase_agreements as a')
    .join('sellers as s', 'a.seller_id', 's.id')
    .join('seller_bank_accounts as sba', 'a.seller_bank_account_id', 'sba.id')
    .join('bank_branches as bb', 'sba.bank_branch_id', 'bb.id')
    .join('banks as bk', 'bb.bank_id', 'bk.id')
    .join('refinery_results as res', 'a.result_id', 'res.id')
    .join('refinery_batches as b', 'res.batch_id', 'b.id')
    .join('refineries as r', 'b.refinery_id', 'r.id')
    .leftJoin('agreement_payments as pay', 'pay.agreement_id', 'a.id')
    .leftJoin('invoices as settle', function (this: Knex.JoinClause) {
      this.on('settle.agreement_id', '=', 'a.id').andOnVal('settle.invoice_type', '=', 'standard')
    })
    .leftJoin('payment_instructions as spi', 'spi.invoice_id', 'settle.id')
    .select(
      'a.*',
      's.name as seller_name',
      's.seller_type',
      'bk.name as bank_name',
      'bb.name as branch_name',
      'sba.account_no',
      'sba.account_holder_name',
      'res.fine_weight_grams',
      'res.purity_percent',
      'res.total_value_tzs',
      'b.id as batch_id',
      'b.batch_ref',
      'r.name as refinery_name',
      'pay.id as payment_id',
      'pay.amount_tzs as payment_amount_tzs',
      'pay.paid_date as payment_paid_date',
      'pay.payment_reference as payment_reference',
      'pay.paid_by as payment_paid_by',
      'settle.id as settlement_invoice_id',
      'settle.invoice_no as settlement_invoice_no',
      'settle.amount_tzs as settlement_amount_tzs',
      'settle.status as settlement_status',
      'spi.status as settlement_instruction_status',
      'spi.external_reference as settlement_external_reference',
      'spi.paid_date as settlement_paid_date',
    )
}

function toAgreement(row: AgreementRow) {
  return {
    id: row.id,
    agreementNo: row.agreement_no,
    resultId: row.result_id,
    sellerId: row.seller_id,
    sellerName: row.seller_name,
    bankAccount: {
      id: row.seller_bank_account_id,
      bankName: row.bank_name,
      branchName: row.branch_name,
      accountNo: row.account_no,
      accountHolderName: row.account_holder_name,
    },
    batchId: row.batch_id,
    batchRef: row.batch_ref,
    refineryName: row.refinery_name,
    fineWeightGrams: Number(row.fine_weight_grams),
    purityPercent: Number(row.purity_percent),
    totalValueTzs: row.total_value_tzs === null ? null : Number(row.total_value_tzs),
    toRegion: row.to_region,
    totalValueWords: row.total_value_words,
    declarationDate: row.declaration_date,
    governmentWitnessName: row.government_witness_name,
    governmentWitnessPosition: row.government_witness_position,
    governmentWitnessDate: row.government_witness_date,
    refineryAckDate: row.refinery_ack_date,
    bankOfficialName: row.bank_official_name,
    bankOfficialPosition: row.bank_official_position,
    bankOfficialDate: row.bank_official_date,
    attachmentFileName: row.attachment_file_name,
    stage: row.stage,
    payment: row.payment_id
      ? {
          id: row.payment_id,
          amountTzs: Number(row.payment_amount_tzs),
          paidDate: row.payment_paid_date,
          paymentReference: row.payment_reference,
          paidBy: row.payment_paid_by,
        }
      : null,
    settlementInvoice: row.settlement_invoice_id
      ? {
          invoiceNo: row.settlement_invoice_no,
          amountTzs: Number(row.settlement_amount_tzs),
          status: row.settlement_status,
          paymentInstruction: row.settlement_instruction_status
            ? {
                status: row.settlement_instruction_status,
                externalReference: row.settlement_external_reference,
                paidDate: row.settlement_paid_date,
              }
            : null,
        }
      : null,
    createdAt: row.created_at,
  }
}

router.get('/', async (_req, res) => {
  const agreements = await agreementsQuery().orderBy('a.created_at', 'desc')
  const approvalsByAgreement = await getApprovalsByAgreement(agreements.map((a) => a.id))
  res.json(agreements.map((row) => ({ ...toAgreement(row), approvals: approvalsByAgreement.get(row.id) ?? [] })))
})

/** Agreed refinery results with no GPA yet, to populate a "create agreement" picker. */
router.get('/eligible-results', async (_req, res) => {
  const results = await db('refinery_results as res')
    .join('refinery_batches as b', 'res.batch_id', 'b.id')
    .join('sellers as s', 'b.seller_id', 's.id')
    .leftJoin('gold_purchase_agreements as a', 'a.result_id', 'res.id')
    .where('res.decision', 'agreed')
    .whereNull('a.id')
    .select(
      'res.id',
      'res.fine_weight_grams',
      'res.purity_percent',
      'res.total_value_tzs',
      'b.batch_ref',
      's.id as seller_id',
      's.name as seller_name',
    )
  res.json(
    results.map((r) => ({
      resultId: r.id,
      sellerId: r.seller_id,
      sellerName: r.seller_name,
      batchRef: r.batch_ref,
      fineWeightGrams: Number(r.fine_weight_grams),
      purityPercent: Number(r.purity_percent),
      totalValueTzs: r.total_value_tzs === null ? null : Number(r.total_value_tzs),
    })),
  )
})

/**
 * Agreements sitting at this user's own step in the approval chain -
 * powers the Topbar notification badge and the Approvals Inbox page.
 * "Next step" is always well-defined: the approve-step handler enforces
 * gfo -> verifier1 -> final order, so exactly one step per agreement is
 * ever awaiting action at a time.
 */
router.get('/pending-approvals', async (req, res) => {
  const roles = req.user?.roles ?? []
  if (roles.length === 0) {
    res.json([])
    return
  }

  const agreements = await agreementsQuery().whereIn('a.stage', ['received', 'verification'])
  if (agreements.length === 0) {
    res.json([])
    return
  }
  const approvalsByAgreement = await getApprovalsByAgreement(agreements.map((a) => a.id))

  const pending = agreements
    .map((row) => {
      const approvals = approvalsByAgreement.get(row.id) ?? []
      const byStep = new Map(approvals.map((a) => [a.step, a]))
      const nextStep = APPROVAL_STEPS.find((step) => !byStep.get(step)?.approvedAt)
      const approval = nextStep ? byStep.get(nextStep) : undefined
      if (!approval || !roles.includes(approval.requiredRole)) return null
      return {
        id: row.id,
        agreementNo: row.agreement_no,
        sellerName: row.seller_name,
        totalValueTzs: row.total_value_tzs === null ? null : Number(row.total_value_tzs),
        stage: row.stage,
        step: nextStep,
        requiredRole: approval.requiredRole,
      }
    })
    .filter((row) => row !== null)
    .sort((a, b) => a.agreementNo.localeCompare(b.agreementNo))

  res.json(pending)
})

router.get('/:id', async (req, res) => {
  const row = await agreementsQuery().where('a.id', req.params.id).first()
  if (!row) {
    res.status(404).json({ message: 'Gold purchase agreement not found' })
    return
  }
  const approvalsByAgreement = await getApprovalsByAgreement([row.id])
  res.json({
    ...toAgreement(row),
    approvals: approvalsByAgreement.get(row.id) ?? [],
    prepaymentContext: await buildPrepaymentContext(row),
  })
})

/**
 * Everything needed to render the three print-ready documents (Gold
 * Purchase Agreement, receiving/assay receipts, and the underlying
 * transportation permits) from live data - assembled here so the print
 * pages don't have to stitch together several separate fetches.
 */
router.get('/:id/documents', async (req, res) => {
  const row = await agreementsQuery().where('a.id', req.params.id).first()
  if (!row) {
    res.status(404).json({ message: 'Gold purchase agreement not found' })
    return
  }

  const batch = await db('refinery_batches').where({ id: row.batch_id }).first()

  const [sellerRow, refinery, result, mineralItemRows, batchPermitRows] = await Promise.all([
    sellersQuery().where('s.id', row.seller_id).first(),
    db('refineries').where({ id: batch.refinery_id }).first(),
    db('refinery_results').where({ id: row.result_id }).select('result_date').first(),
    db('refinery_result_items as i')
      .join('mineral_types as mt', 'i.mineral_type_id', 'mt.id')
      .where('i.result_id', row.result_id)
      .select(
        'mt.name as mineral_type_name',
        'i.melted_weight_grams',
        'i.purity_percent',
        'i.price_per_gram_tzs',
        'i.fine_weight_grams',
        'i.total_value_tzs',
      ),
    db('refinery_batch_permits').where({ batch_id: row.batch_id }).select('permit_id'),
  ])

  const permitRows = batchPermitRows.length
    ? await permitsQuery().whereIn(
        'p.id',
        batchPermitRows.map((r) => r.permit_id as string),
      )
    : []

  res.json({
    agreement: { ...toAgreement(row), approvals: [] },
    resultDate: result.result_date as string,
    seller: toSeller(sellerRow!, []),
    refinery: refinery
      ? { id: refinery.id, name: refinery.name, address: refinery.address, phone: refinery.phone, email: refinery.email }
      : null,
    batch: {
      id: batch.id,
      batchRef: batch.batch_ref,
      reference: batch.reference,
      receivedAt: batch.received_at,
      receivedTime: batch.received_time,
      receivedWeightGrams: Number(batch.received_weight_grams),
      broughtByName: batch.brought_by_name,
      witnessName: batch.witness_name,
      refineryRepresentativeName: batch.refinery_representative_name,
    },
    mineralItems: mineralItemRows.map((r) => ({
      mineralTypeName: r.mineral_type_name as string,
      meltedWeightGrams: Number(r.melted_weight_grams),
      purityPercent: Number(r.purity_percent),
      pricePerGramTzs: r.price_per_gram_tzs === null ? null : Number(r.price_per_gram_tzs),
      fineWeightGrams: Number(r.fine_weight_grams),
      totalValueTzs: r.total_value_tzs === null ? null : Number(r.total_value_tzs),
    })),
    permits: permitRows.map(toPermit),
  })
})

router.post('/', async (req, res) => {
  const {
    agreementNo,
    resultId,
    sellerBankAccountId,
    toRegion,
    totalValueWords,
    declarationDate,
    governmentWitnessName,
    governmentWitnessPosition,
    governmentWitnessDate,
    refineryAckDate,
    bankOfficialName,
    bankOfficialPosition,
    bankOfficialDate,
  } = req.body ?? {}

  if (typeof agreementNo !== 'string' || !agreementNo.trim()) {
    res.status(400).json({ message: 'Agreement number is required' })
    return
  }
  if (typeof resultId !== 'string' || !resultId.trim()) {
    res.status(400).json({ message: 'A refinery result is required' })
    return
  }
  if (typeof sellerBankAccountId !== 'string' || !sellerBankAccountId.trim()) {
    res.status(400).json({ message: 'A seller bank account is required' })
    return
  }

  const result = await db('refinery_results').where({ id: resultId }).first()
  if (!result) {
    res.status(400).json({ message: 'Selected refinery result does not exist' })
    return
  }
  if (result.decision !== 'agreed') {
    res.status(400).json({ message: 'An agreement can only be created from a refinery result the seller agreed to' })
    return
  }
  if (result.total_value_tzs === null || result.total_value_tzs === undefined) {
    res.status(400).json({
      message: 'The selected refinery result has no total value (TZS) recorded - it must be set before an agreement can be created',
    })
    return
  }
  const existingAgreement = await db('gold_purchase_agreements').where({ result_id: resultId }).first()
  if (existingAgreement) {
    res.status(409).json({ message: 'A gold purchase agreement already exists for this refinery result' })
    return
  }

  const batch = await db('refinery_batches').where({ id: result.batch_id }).first()
  const sellerId = batch.seller_id

  const bankAccount = await db('seller_bank_accounts').where({ id: sellerBankAccountId }).first()
  if (!bankAccount || bankAccount.seller_id !== sellerId) {
    res.status(400).json({ message: 'Selected bank account does not belong to this seller' })
    return
  }

  const duplicateNo = await db('gold_purchase_agreements')
    .whereRaw('LOWER(??) = ?', ['agreement_no', agreementNo.trim().toLowerCase()])
    .first()
  if (duplicateNo) {
    res.status(409).json({ message: 'An agreement with this number already exists' })
    return
  }

  const now = new Date()
  const agreement = {
    id: nextId(),
    agreement_no: agreementNo.trim(),
    result_id: resultId,
    seller_id: sellerId,
    seller_bank_account_id: sellerBankAccountId,
    to_region: typeof toRegion === 'string' && toRegion.trim() ? toRegion.trim() : null,
    total_value_words: typeof totalValueWords === 'string' && totalValueWords.trim() ? totalValueWords.trim() : null,
    declaration_date: typeof declarationDate === 'string' && declarationDate.trim() ? declarationDate.trim() : null,
    government_witness_name:
      typeof governmentWitnessName === 'string' && governmentWitnessName.trim() ? governmentWitnessName.trim() : null,
    government_witness_position:
      typeof governmentWitnessPosition === 'string' && governmentWitnessPosition.trim()
        ? governmentWitnessPosition.trim()
        : null,
    government_witness_date:
      typeof governmentWitnessDate === 'string' && governmentWitnessDate.trim() ? governmentWitnessDate.trim() : null,
    refinery_ack_date: typeof refineryAckDate === 'string' && refineryAckDate.trim() ? refineryAckDate.trim() : null,
    bank_official_name: typeof bankOfficialName === 'string' && bankOfficialName.trim() ? bankOfficialName.trim() : null,
    bank_official_position:
      typeof bankOfficialPosition === 'string' && bankOfficialPosition.trim() ? bankOfficialPosition.trim() : null,
    bank_official_date: typeof bankOfficialDate === 'string' && bankOfficialDate.trim() ? bankOfficialDate.trim() : null,
    stage: 'received',
    created_at: now,
    updated_at: now,
  }

  const finalRole = requiredFinalRole(Number(result.total_value_tzs))
  await db.transaction(async (trx) => {
    await trx('gold_purchase_agreements').insert(agreement)
    await bulkInsert(trx, 'agreement_approvals', [
      { id: nextId(), agreement_id: agreement.id, step: 'gfo', required_role: 'GFO' },
      { id: nextId(), agreement_id: agreement.id, step: 'verifier1', required_role: 'Verifier1' },
      { id: nextId(), agreement_id: agreement.id, step: 'final', required_role: finalRole },
    ])
    // No ledger entry here - the seller is only credited once this
    // agreement clears final approval (see settleAgreement, called from
    // POST /:id/approvals/final/approve), not merely on being raised.
  })

  const row = await agreementsQuery().where('a.id', agreement.id).first()
  const approvalsByAgreement = await getApprovalsByAgreement([agreement.id])
  res.status(201).json({ ...toAgreement(row as AgreementRow), approvals: approvalsByAgreement.get(agreement.id) ?? [] })
})

interface PrepaymentInvoiceRow {
  id: string
  invoice_no: string
  amount_tzs: string
  status: string
  paid_date: string | null
}

/**
 * Shared by settleAgreement (the real settlement, run once at final
 * approval) and the read-only preview surfaced on GET /:id before that -
 * both must agree on exactly which prepayment invoice a GPA nets
 * against, so this is the one place that lookup lives. Takes either `db`
 * or a transaction so the preview can run outside of one.
 */
async function findLsmPrepaymentInvoice(
  queryable: Knex,
  resultId: string,
  sellerId: string,
): Promise<PrepaymentInvoiceRow | undefined> {
  const result = await queryable('refinery_results').where({ id: resultId }).first()
  const batchPermits = await queryable('refinery_batch_permits').where({ batch_id: result.batch_id }).select('permit_id')
  if (batchPermits.length === 0) return undefined
  const consignment = await queryable('lsm_consignments')
    .whereIn(
      'permit_id',
      batchPermits.map((p) => p.permit_id),
    )
    .where({ seller_id: sellerId })
    .first()
  if (!consignment) return undefined
  return queryable('invoices').where({ consignment_id: consignment.id, invoice_type: 'prepayment' }).first()
}

/**
 * A read-only preview of the same prepayment-netting math settleAgreement
 * performs at final approval, for an LSM agreement that hasn't reached
 * that point yet - so a verifier reviewing it can already see it's
 * applying against a 95% prepayment already raised (and, once paid,
 * already disbursed) for this consignment, and what will still be owed
 * on top of it. Once the real settlement exists (settlementInvoice),
 * that's authoritative instead - callers should skip this once
 * row.settlement_invoice_id is set, so there's never two conflicting
 * numbers on screen.
 */
async function buildPrepaymentContext(row: AgreementRow) {
  if (row.seller_type !== 'LSM' || row.settlement_invoice_id) return null
  const prepaymentInvoice = await findLsmPrepaymentInvoice(db, row.result_id, row.seller_id)
  if (!prepaymentInvoice) return null
  const prepaymentAmountTzs = Number(prepaymentInvoice.amount_tzs)
  const totalValueTzs = row.total_value_tzs === null ? null : Number(row.total_value_tzs)
  return {
    invoiceNo: prepaymentInvoice.invoice_no,
    amountTzs: prepaymentAmountTzs,
    paid: prepaymentInvoice.status === 'paid',
    paidDate: prepaymentInvoice.paid_date,
    amountOwingTzs: totalValueTzs === null ? null : totalValueTzs - prepaymentAmountTzs,
  }
}

/**
 * Runs once an agreement clears final approval: raises the settlement
 * invoice for the confirmed value and posts its CREDIT. For an LSM
 * seller, also applies (DEBITs) whatever prepayment was already raised
 * for the matching consignment - the two postings telescope to the
 * correct net regardless of whether that prepayment has itself been paid
 * yet. Whatever remains (`net`) is what actually still needs to be
 * disbursed:
 *  - net > 0: a payment_instructions row is created for that net amount
 *    (never the invoice's full amount - see the plan notes on why the
 *    LSM top-up case must not double-count the prepayment).
 *  - net <= 0: nothing left to pay (or the seller was overpaid, which is
 *    a refund matter surfaced by the existing LSM over/under-payment
 *    report, not a new outgoing payment) - the invoice is marked paid
 *    immediately and the caller should move the agreement straight to
 *    payment_completed.
 */
async function settleAgreement(
  trx: Knex.Transaction,
  agreement: { id: string; agreement_no: string; seller_id: string; seller_bank_account_id: string; result_id: string },
  totalValueTzs: number,
  sellerType: 'ASM' | 'LSM',
  officers: { originatingUserId: string | null; verifyingUserId: string | null },
): Promise<{ settledImmediately: boolean }> {
  const now = new Date()
  const today = now.toISOString().slice(0, 10)
  const invoiceId = nextId()
  const invoiceNo = `STD-${agreement.agreement_no}`

  const prepaymentInvoice =
    sellerType === 'LSM' ? await findLsmPrepaymentInvoice(trx, agreement.result_id, agreement.seller_id) : undefined

  await trx('invoices').insert({
    id: invoiceId,
    invoice_no: invoiceNo,
    seller_id: agreement.seller_id,
    invoice_type: 'standard',
    agreement_id: agreement.id,
    applied_to_invoice_id: prepaymentInvoice?.id ?? null,
    amount_tzs: totalValueTzs,
    status: 'unpaid',
    created_at: now,
  })
  await postLedgerEntry(trx, {
    sellerId: agreement.seller_id,
    transactionDate: today,
    description: `Settlement invoice ${invoiceNo} raised (confirmed value)`,
    reference: invoiceNo,
    amountCr: totalValueTzs,
    invoiceId,
  })

  let net = totalValueTzs
  if (prepaymentInvoice) {
    const prepaymentAmount = Number(prepaymentInvoice.amount_tzs)
    await postLedgerEntry(trx, {
      sellerId: agreement.seller_id,
      transactionDate: today,
      description: `Prepayment ${prepaymentInvoice.invoice_no} applied against settlement invoice ${invoiceNo}`,
      reference: prepaymentInvoice.invoice_no,
      amountDr: prepaymentAmount,
      invoiceId: prepaymentInvoice.id,
    })
    net = totalValueTzs - prepaymentAmount
  }

  if (net <= 0) {
    await trx('invoices').where({ id: invoiceId }).update({ status: 'paid', paid_date: today })
    return { settledImmediately: true }
  }

  const bankAccount = await trx('seller_bank_accounts as sba')
    .join('bank_branches as bb', 'sba.bank_branch_id', 'bb.id')
    .join('banks as bk', 'bb.bank_id', 'bk.id')
    .where('sba.id', agreement.seller_bank_account_id)
    .select('bk.name as bank_name', 'bb.name as branch_name', 'sba.account_no', 'sba.account_holder_name')
    .first()

  await createPaymentInstruction(trx, {
    invoiceId,
    sellerId: agreement.seller_id,
    amountTzs: net,
    bankAccount: {
      bankName: bankAccount.bank_name,
      branchName: bankAccount.branch_name,
      accountNo: bankAccount.account_no,
      accountHolderName: bankAccount.account_holder_name,
    },
    ...officers,
  })

  return { settledImmediately: false }
}

/**
 * Maker-checker-approver payment chain: gfo -> verifier1 -> final (routed
 * to Verifier2/Verifier3/Deputy Governor EFP by the agreement's TZS value,
 * fixed at creation time). Reaching processing_payment (or, if nothing
 * remains owed, payment_completed directly) is what runs settleAgreement.
 */
router.post('/:id/approvals/:step/approve', async (req, res) => {
  const { id, step } = req.params
  if (!APPROVAL_STEPS.includes(step as ApprovalStep)) {
    res.status(400).json({ message: 'Invalid approval step' })
    return
  }

  const agreement = await db('gold_purchase_agreements').where({ id }).first()
  if (!agreement) {
    res.status(404).json({ message: 'Gold purchase agreement not found' })
    return
  }

  const approvals = await db<ApprovalRow>('agreement_approvals').where({ agreement_id: id })
  const byStep = new Map(approvals.map((a) => [a.step, a]))
  const target = byStep.get(step as ApprovalStep)
  if (!target) {
    res.status(404).json({ message: 'Approval step not found for this agreement' })
    return
  }
  if (target.approved_at) {
    res.status(409).json({ message: 'This step has already been approved' })
    return
  }
  if (step === 'verifier1' && !byStep.get('gfo')?.approved_at) {
    res.status(400).json({ message: 'GFO must verify before Verifier1 can review' })
    return
  }
  if (step === 'final' && !byStep.get('verifier1')?.approved_at) {
    res.status(400).json({ message: 'Verifier1 must review before final approval' })
    return
  }

  const roles = req.user?.roles ?? []
  if (!roles.includes(target.required_role)) {
    res.status(403).json({ message: `Only a ${target.required_role} can approve this step` })
    return
  }

  const { notes } = req.body ?? {}
  const now = new Date()

  await db.transaction(async (trx) => {
    await trx('agreement_approvals').where({ id: target.id }).update({
      approved_by_user_id: req.user!.id,
      approved_at: now,
      notes: typeof notes === 'string' && notes.trim() ? notes.trim() : null,
    })

    let nextStage: string | null = null
    if (step === 'gfo' && agreement.stage === 'received') {
      nextStage = 'verification'
    } else if (step !== 'gfo' && agreement.stage === 'verification') {
      const verifier1Done = step === 'verifier1' ? true : Boolean(byStep.get('verifier1')?.approved_at)
      const finalDone = step === 'final' ? true : Boolean(byStep.get('final')?.approved_at)
      if (verifier1Done && finalDone) {
        nextStage = 'processing_payment'
      }
    }

    if (nextStage === 'processing_payment') {
      const result = await trx('refinery_results').where({ id: agreement.result_id }).first()
      const seller = await trx('sellers').where({ id: agreement.seller_id }).first()
      const { settledImmediately } = await settleAgreement(
        trx,
        agreement,
        Number(result.total_value_tzs),
        seller.seller_type,
        // Maker = whoever approved the GFO step; verifier = the user giving
        // this (final) approval that triggers settlement.
        { originatingUserId: byStep.get('gfo')?.approved_by_user_id ?? null, verifyingUserId: req.user!.id },
      )
      if (settledImmediately) {
        nextStage = 'payment_completed'
      }
    }

    if (nextStage) {
      await trx('gold_purchase_agreements').where({ id }).update({ stage: nextStage, updated_at: now })
    }
  })

  const row = (await agreementsQuery().where('a.id', id).first()) as AgreementRow
  const approvalsByAgreement = await getApprovalsByAgreement([id])
  res.json({
    ...toAgreement(row),
    approvals: approvalsByAgreement.get(id) ?? [],
    prepaymentContext: await buildPrepaymentContext(row),
  })
})

/** Uploads (or replaces) the scanned/signed copy of the agreement. */
router.post('/:id/attachment', upload.single('file'), async (req, res) => {
  const agreement = await db('gold_purchase_agreements').where({ id: req.params.id }).first()
  if (!agreement) {
    res.status(404).json({ message: 'Gold purchase agreement not found' })
    return
  }
  if (!req.file) {
    res.status(400).json({ message: 'A file is required' })
    return
  }

  await db('gold_purchase_agreements').where({ id: req.params.id }).update({
    attachment_file_name: req.file.originalname,
    attachment_stored_name: req.file.filename,
  })

  const row = await agreementsQuery().where('a.id', req.params.id).first()
  const approvalsByAgreement = await getApprovalsByAgreement([req.params.id])
  res.json({ ...toAgreement(row as AgreementRow), approvals: approvalsByAgreement.get(req.params.id) ?? [] })
})

router.get('/:id/attachment', async (req, res) => {
  const agreement = await db('gold_purchase_agreements').where({ id: req.params.id }).first()
  if (!agreement || !agreement.attachment_stored_name) {
    res.status(404).json({ message: 'No attachment on file for this agreement' })
    return
  }
  res.download(path.join(uploadsDir, agreement.attachment_stored_name), agreement.attachment_file_name)
})

export default router
