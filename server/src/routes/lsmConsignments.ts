import { Router, type Request } from 'express'
import { nextId } from '../lib/db.js'
import { postLedgerEntry } from '../lib/ledger.js'
import { db } from '../lib/knex.js'
import { hasGlobalAccess } from '../lib/scope.js'
import { createPaymentInstruction } from './paymentInstructions.js'

const router = Router()

const PREPAYMENT_RATE = 0.95

function isLsmScoped(req: Request): boolean {
  return !hasGlobalAccess(req.user) && (req.user?.roles ?? []).includes('LSM Officer')
}

interface ConsignmentRow {
  id: string
  seller_id: string
  seller_name: string
  permit_id: string
  permit_no: string
  mineral_type_id: string
  mineral_type_name: string
  price_per_gram_tzs: string
  weight_grams: string
  total_value_tzs: string
  created_at: Date
}

function consignmentsQuery() {
  return db<ConsignmentRow>('lsm_consignments as c')
    .join('sellers as s', 'c.seller_id', 's.id')
    .join('transportation_permits as p', 'c.permit_id', 'p.id')
    .join('mineral_types as mt', 'c.mineral_type_id', 'mt.id')
    .select(
      'c.*',
      's.name as seller_name',
      'p.permit_no',
      'mt.name as mineral_type_name',
    )
}

function toConsignment(row: ConsignmentRow) {
  return {
    id: row.id,
    sellerId: row.seller_id,
    sellerName: row.seller_name,
    permitId: row.permit_id,
    permitNo: row.permit_no,
    mineralTypeId: row.mineral_type_id,
    mineralTypeName: row.mineral_type_name,
    pricePerGramTzs: Number(row.price_per_gram_tzs),
    weightGrams: Number(row.weight_grams),
    totalValueTzs: Number(row.total_value_tzs),
    createdAt: row.created_at,
  }
}

router.get('/', async (req, res) => {
  if (!hasGlobalAccess(req.user) && !isLsmScoped(req)) {
    res.json([])
    return
  }
  let query = consignmentsQuery()
  if (isLsmScoped(req)) {
    query = query.where('c.seller_id', req.user!.lsmSellerId)
  }
  const rows = await query.orderBy('c.created_at', 'desc')
  res.json(rows.map(toConsignment))
})

/**
 * Recording a consignment triggers a prepayment invoice for 95% of its
 * declared value, plus the matching CREDIT ledger entry - both posted in
 * the same transaction as the consignment itself.
 */
router.post('/', async (req, res) => {
  if (!(req.user?.roles ?? []).includes('LSM Officer')) {
    res.status(403).json({ message: 'Only LSM Officer staff can record a consignment' })
    return
  }
  if (!req.user?.lsmSellerId) {
    res.status(400).json({ message: 'Your account has no LSM seller assigned - contact an administrator' })
    return
  }

  const { permitId, mineralTypeId, weightGrams } = req.body ?? {}

  if (typeof permitId !== 'string' || !permitId.trim()) {
    res.status(400).json({ message: 'A transportation permit is required' })
    return
  }
  if (typeof mineralTypeId !== 'string' || !mineralTypeId.trim()) {
    res.status(400).json({ message: 'Mineral type is required' })
    return
  }
  const weight = Number(weightGrams)
  if (!Number.isFinite(weight) || weight <= 0) {
    res.status(400).json({ message: 'Weight (grams) must be a positive number' })
    return
  }

  const permit = await db('transportation_permits').where({ id: permitId }).first()
  if (!permit) {
    res.status(400).json({ message: 'Selected permit does not exist' })
    return
  }
  if (permit.seller_id !== req.user.lsmSellerId) {
    res.status(403).json({ message: 'This permit does not belong to your LSM seller' })
    return
  }
  if (permit.status !== 'in_transit' || permit.destination_type !== 'refinery') {
    res.status(400).json({ message: 'The permit must be in transit to a refinery' })
    return
  }
  const mineralType = await db('mineral_types').where({ id: mineralTypeId }).first()
  if (!mineralType) {
    res.status(400).json({ message: 'Selected mineral type does not exist' })
    return
  }
  const existingConsignment = await db('lsm_consignments').where({ permit_id: permitId }).first()
  if (existingConsignment) {
    res.status(409).json({ message: 'A consignment has already been recorded against this permit' })
    return
  }

  // Price always comes from the mineral price list for today's date,
  // never a figure typed in by the LSM Officer - same principle already
  // applied to refinery results.
  const today = new Date().toISOString().slice(0, 10)
  const priceRow = await db('mineral_prices')
    .where({ mineral_type_id: mineralTypeId, price_date: today })
    .first()
  if (!priceRow) {
    res.status(400).json({
      message: `No price on file for ${mineralType.name} today (${today}). Ask an administrator to set one in Mineral Prices before recording this consignment.`,
    })
    return
  }
  const price = Number(priceRow.price_per_gram_tzs)

  // The prepayment now goes through the same payment-instructions
  // interface table as GPA settlements - a bank account to snapshot is a
  // hard prerequisite, not optional.
  const bankAccounts = await db('seller_bank_accounts as sba')
    .join('bank_branches as bb', 'sba.bank_branch_id', 'bb.id')
    .join('banks as bk', 'bb.bank_id', 'bk.id')
    .where('sba.seller_id', req.user.lsmSellerId)
    .select(
      'sba.is_primary',
      'bk.name as bank_name',
      'bb.name as branch_name',
      'sba.account_no',
      'sba.account_holder_name',
    )
  const bankAccount = bankAccounts.find((a) => a.is_primary) ?? (bankAccounts.length === 1 ? bankAccounts[0] : undefined)
  if (!bankAccount) {
    res.status(400).json({
      message: 'Your LSM seller has no primary bank account on file - add one before recording a consignment',
    })
    return
  }

  const totalValue = price * weight
  const prepaymentAmount = Math.round(totalValue * PREPAYMENT_RATE * 100) / 100
  const now = new Date()
  const consignmentId = nextId()
  const invoiceId = nextId()
  const invoiceNo = `PP-${permit.permit_no}`

  await db.transaction(async (trx) => {
    await trx('lsm_consignments').insert({
      id: consignmentId,
      seller_id: req.user!.lsmSellerId,
      permit_id: permitId,
      mineral_type_id: mineralTypeId,
      price_per_gram_tzs: price,
      weight_grams: weight,
      total_value_tzs: totalValue,
      created_at: now,
    })
    await trx('invoices').insert({
      id: invoiceId,
      invoice_no: invoiceNo,
      seller_id: req.user!.lsmSellerId,
      invoice_type: 'prepayment',
      consignment_id: consignmentId,
      amount_tzs: prepaymentAmount,
      status: 'unpaid',
      created_at: now,
    })
    await postLedgerEntry(trx, {
      sellerId: req.user!.lsmSellerId as string,
      transactionDate: today,
      description: `Prepayment invoice raised for consignment on permit ${permit.permit_no}`,
      reference: invoiceNo,
      amountCr: prepaymentAmount,
      invoiceId,
    })
    await createPaymentInstruction(trx, {
      invoiceId,
      sellerId: req.user!.lsmSellerId as string,
      amountTzs: prepaymentAmount,
      bankAccount: {
        bankName: bankAccount.bank_name,
        branchName: bankAccount.branch_name,
        accountNo: bankAccount.account_no,
        accountHolderName: bankAccount.account_holder_name,
      },
      // No approval chain for a prepayment - the LSM officer recording the
      // consignment is both originator and verifier.
      originatingUserId: req.user!.id,
      verifyingUserId: req.user!.id,
    })
  })

  const row = await consignmentsQuery().where('c.id', consignmentId).first()
  res.status(201).json(toConsignment(row as ConsignmentRow))
})

export default router
