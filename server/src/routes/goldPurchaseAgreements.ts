import fs from 'node:fs'
import path from 'node:path'
import { Router } from 'express'
import multer from 'multer'
import { nextId } from '../lib/db.js'
import { postLedgerEntry } from '../lib/ledger.js'
import { db } from '../lib/knex.js'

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
  seller_bank_account_id: string
  bank_name: string
  branch_name: string
  account_no: string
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
    .select(
      'a.*',
      's.name as seller_name',
      'bk.name as bank_name',
      'bb.name as branch_name',
      'sba.account_no',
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

router.get('/:id', async (req, res) => {
  const row = await agreementsQuery().where('a.id', req.params.id).first()
  if (!row) {
    res.status(404).json({ message: 'Gold purchase agreement not found' })
    return
  }
  const approvalsByAgreement = await getApprovalsByAgreement([row.id])
  res.json({ ...toAgreement(row), approvals: approvalsByAgreement.get(row.id) ?? [] })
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
  const seller = await db('sellers').where({ id: sellerId }).first()
  const isLsmSeller = seller?.seller_type === 'LSM'

  const bankAccount = await db('seller_bank_accounts').where({ id: sellerBankAccountId }).first()
  if (!bankAccount || bankAccount.seller_id !== sellerId) {
    res.status(400).json({ message: 'Selected bank account does not belong to this seller' })
    return
  }

  const duplicateNo = await db('gold_purchase_agreements')
    .whereRaw('LOWER(agreement_no) = ?', [agreementNo.trim().toLowerCase()])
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
    await trx('agreement_approvals').insert([
      { id: nextId(), agreement_id: agreement.id, step: 'gfo', required_role: 'GFO' },
      { id: nextId(), agreement_id: agreement.id, step: 'verifier1', required_role: 'Verifier1' },
      { id: nextId(), agreement_id: agreement.id, step: 'final', required_role: finalRole },
    ])
    // Every agreement is a creditor obligation from the moment it's
    // raised. LSM sellers are the exception: their credit is posted when
    // the standard invoice is generated (alongside the prepayment being
    // applied against it), not here - otherwise the full value would be
    // credited twice.
    if (!isLsmSeller) {
      await postLedgerEntry(trx, {
        sellerId,
        transactionDate: now.toISOString().slice(0, 10),
        description: `Gold Purchase Agreement ${agreement.agreement_no} raised`,
        reference: agreement.agreement_no,
        amountCr: Number(result.total_value_tzs),
      })
    }
  })

  const row = await agreementsQuery().where('a.id', agreement.id).first()
  const approvalsByAgreement = await getApprovalsByAgreement([agreement.id])
  res.status(201).json({ ...toAgreement(row as AgreementRow), approvals: approvalsByAgreement.get(agreement.id) ?? [] })
})

/**
 * Maker-checker-approver payment chain: gfo -> verifier1 -> final (routed
 * to Verifier2/Verifier3/Deputy Governor EFP by the agreement's TZS value,
 * fixed at creation time). Approving the last step reaching processing_payment
 * is what unlocks POST /:id/pay.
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
    if (nextStage) {
      await trx('gold_purchase_agreements').where({ id }).update({ stage: nextStage, updated_at: now })
    }
  })

  const row = await agreementsQuery().where('a.id', id).first()
  const approvalsByAgreement = await getApprovalsByAgreement([id])
  res.json({ ...toAgreement(row as AgreementRow), approvals: approvalsByAgreement.get(id) ?? [] })
})

/**
 * Pay Seller: records the actual payment made against an agreement and
 * moves it from processing_payment to payment_completed in one step.
 */
router.post('/:id/pay', async (req, res) => {
  const agreement = await db('gold_purchase_agreements').where({ id: req.params.id }).first()
  if (!agreement) {
    res.status(404).json({ message: 'Gold purchase agreement not found' })
    return
  }
  if (agreement.stage !== 'processing_payment') {
    res.status(400).json({ message: 'This agreement must be at the processing_payment stage before it can be paid' })
    return
  }
  const existingPayment = await db('agreement_payments').where({ agreement_id: req.params.id }).first()
  if (existingPayment) {
    res.status(409).json({ message: 'A payment has already been recorded for this agreement' })
    return
  }

  const { amountTzs, paidDate, paymentReference, paidBy, notes } = req.body ?? {}
  const amount = Number(amountTzs)
  if (!Number.isFinite(amount) || amount <= 0) {
    res.status(400).json({ message: 'Amount (TZS) must be a positive number' })
    return
  }
  if (typeof paidDate !== 'string' || !paidDate.trim() || Number.isNaN(Date.parse(paidDate))) {
    res.status(400).json({ message: 'A valid payment date is required' })
    return
  }

  await db.transaction(async (trx) => {
    await trx('agreement_payments').insert({
      id: nextId(),
      agreement_id: req.params.id,
      amount_tzs: amount,
      paid_date: paidDate,
      payment_reference: typeof paymentReference === 'string' && paymentReference.trim() ? paymentReference.trim() : null,
      paid_by: typeof paidBy === 'string' && paidBy.trim() ? paidBy.trim() : null,
      notes: typeof notes === 'string' && notes.trim() ? notes.trim() : null,
      created_at: new Date(),
    })
    await trx('gold_purchase_agreements')
      .where({ id: req.params.id })
      .update({ stage: 'payment_completed', updated_at: new Date() })
    await postLedgerEntry(trx, {
      sellerId: agreement.seller_id,
      transactionDate: paidDate,
      description: `Payment made for agreement ${agreement.agreement_no}`,
      reference: agreement.agreement_no,
      amountDr: amount,
    })
  })

  const row = await agreementsQuery().where('a.id', req.params.id).first()
  const approvalsByAgreement = await getApprovalsByAgreement([req.params.id])
  res.json({ ...toAgreement(row as AgreementRow), approvals: approvalsByAgreement.get(req.params.id) ?? [] })
})

/**
 * LSM only: raises the standard invoice (100% of the confirmed value) for
 * an agreement, linked via applied_to_invoice_id to the prepayment
 * invoice from the same consignment/permit - and posts both the standard
 * invoice's own CREDIT and the prepayment-applied DEBIT in one
 * transaction, landing the running balance on the correct top-up owed (or
 * refund due, if the confirmed value came in under the declared one).
 */
router.post('/:id/generate-standard-invoice', async (req, res) => {
  const agreement = await db('gold_purchase_agreements').where({ id: req.params.id }).first()
  if (!agreement) {
    res.status(404).json({ message: 'Gold purchase agreement not found' })
    return
  }

  const seller = await db('sellers').where({ id: agreement.seller_id }).first()
  if (!seller || seller.seller_type !== 'LSM') {
    res.status(400).json({ message: 'Standard invoices only apply to LSM sellers' })
    return
  }

  const existingStandard = await db('invoices')
    .where({ agreement_id: agreement.id, invoice_type: 'standard' })
    .first()
  if (existingStandard) {
    res.status(409).json({ message: 'A standard invoice has already been generated for this agreement' })
    return
  }

  const result = await db('refinery_results').where({ id: agreement.result_id }).first()
  const batchPermits = await db('refinery_batch_permits')
    .where({ batch_id: result.batch_id })
    .select('permit_id')
  const consignment = await db('lsm_consignments')
    .whereIn('permit_id', batchPermits.map((p) => p.permit_id))
    .where({ seller_id: agreement.seller_id })
    .first()
  if (!consignment) {
    res.status(400).json({ message: 'No LSM consignment was found for this agreement' })
    return
  }
  const prepaymentInvoice = await db('invoices')
    .where({ consignment_id: consignment.id, invoice_type: 'prepayment' })
    .first()
  if (!prepaymentInvoice) {
    res.status(400).json({ message: 'No prepayment invoice was found for this consignment' })
    return
  }

  const totalValue = Number(result.total_value_tzs)
  const now = new Date()
  const today = now.toISOString().slice(0, 10)
  const invoiceId = nextId()
  const invoiceNo = `STD-${agreement.agreement_no}`

  await db.transaction(async (trx) => {
    await trx('invoices').insert({
      id: invoiceId,
      invoice_no: invoiceNo,
      seller_id: agreement.seller_id,
      invoice_type: 'standard',
      agreement_id: agreement.id,
      applied_to_invoice_id: prepaymentInvoice.id,
      amount_tzs: totalValue,
      status: 'unpaid',
      created_at: now,
    })
    await postLedgerEntry(trx, {
      sellerId: agreement.seller_id,
      transactionDate: today,
      description: `Standard invoice ${invoiceNo} raised (confirmed value)`,
      reference: invoiceNo,
      amountCr: totalValue,
      invoiceId,
    })
    await postLedgerEntry(trx, {
      sellerId: agreement.seller_id,
      transactionDate: today,
      description: `Prepayment ${prepaymentInvoice.invoice_no} applied against standard invoice ${invoiceNo}`,
      reference: prepaymentInvoice.invoice_no,
      amountDr: Number(prepaymentInvoice.amount_tzs),
      invoiceId: prepaymentInvoice.id,
    })
  })

  res.status(201).json({ id: invoiceId, invoiceNo, amountTzs: totalValue })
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
