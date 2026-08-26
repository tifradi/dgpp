import { Router } from 'express'
import { nextId } from '../lib/db.js'
import { db } from '../lib/knex.js'

const router = Router()

const STAGE_ORDER = ['received', 'verification', 'processing_payment', 'payment_completed'] as const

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
  res.json(agreements.map(toAgreement))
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
  res.json(toAgreement(row))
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
  await db('gold_purchase_agreements').insert(agreement)

  const row = await agreementsQuery().where('a.id', agreement.id).first()
  res.status(201).json(toAgreement(row as AgreementRow))
})

/**
 * Demo-only: stands in for the real internal-review integrations. Only
 * covers received -> verification -> processing_payment; the final step
 * to payment_completed requires actual payment details and goes through
 * POST /:id/pay instead.
 */
router.post('/:id/advance-stage', async (req, res) => {
  const agreement = await db('gold_purchase_agreements').where({ id: req.params.id }).first()
  if (!agreement) {
    res.status(404).json({ message: 'Gold purchase agreement not found' })
    return
  }

  const currentIndex = STAGE_ORDER.indexOf(agreement.stage)
  if (currentIndex === -1 || agreement.stage === 'processing_payment' || agreement.stage === 'payment_completed') {
    res.status(400).json({
      message:
        agreement.stage === 'payment_completed'
          ? 'This agreement has already reached its final stage'
          : 'Reaching payment_completed requires recording an actual payment - use Pay Seller instead',
    })
    return
  }

  const nextStage = STAGE_ORDER[currentIndex + 1]
  await db('gold_purchase_agreements')
    .where({ id: req.params.id })
    .update({ stage: nextStage, updated_at: new Date() })

  const row = await agreementsQuery().where('a.id', req.params.id).first()
  res.json(toAgreement(row as AgreementRow))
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
  })

  const row = await agreementsQuery().where('a.id', req.params.id).first()
  res.json(toAgreement(row as AgreementRow))
})

export default router
