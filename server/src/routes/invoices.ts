import { Router } from 'express'
import { db } from '../lib/knex.js'

const router = Router()

interface InvoiceRow {
  id: string
  invoice_no: string
  seller_id: string
  seller_name: string
  invoice_type: 'prepayment' | 'standard'
  consignment_id: string | null
  agreement_id: string | null
  applied_to_invoice_id: string | null
  applied_to_invoice_no: string | null
  amount_tzs: string
  status: 'unpaid' | 'paid'
  paid_date: string | null
  payment_reference: string | null
  created_at: Date
}

function invoicesQuery() {
  return db<InvoiceRow>('invoices as i')
    .join('sellers as s', 'i.seller_id', 's.id')
    .leftJoin('invoices as applied', 'i.applied_to_invoice_id', 'applied.id')
    .select(
      'i.*',
      's.name as seller_name',
      'applied.invoice_no as applied_to_invoice_no',
    )
}

function toInvoice(row: InvoiceRow) {
  return {
    id: row.id,
    invoiceNo: row.invoice_no,
    sellerId: row.seller_id,
    sellerName: row.seller_name,
    invoiceType: row.invoice_type,
    consignmentId: row.consignment_id,
    agreementId: row.agreement_id,
    appliedToInvoiceId: row.applied_to_invoice_id,
    appliedToInvoiceNo: row.applied_to_invoice_no,
    amountTzs: Number(row.amount_tzs),
    status: row.status,
    paidDate: row.paid_date,
    paymentReference: row.payment_reference,
    createdAt: row.created_at,
  }
}

/** Optional filters: sellerId, status, type - e.g. type=prepayment&status=unpaid for "unsettled prepayments". */
router.get('/', async (req, res) => {
  let query = invoicesQuery()
  if (typeof req.query.sellerId === 'string' && req.query.sellerId) {
    query = query.where('i.seller_id', req.query.sellerId)
  }
  if (req.query.status === 'unpaid' || req.query.status === 'paid') {
    query = query.where('i.status', req.query.status)
  }
  if (req.query.type === 'prepayment' || req.query.type === 'standard') {
    query = query.where('i.invoice_type', req.query.type)
  }
  const rows = await query.orderBy('i.created_at', 'desc')
  res.json(rows.map(toInvoice))
})

interface RelatedInvoiceRow {
  invoice_no: string
  invoice_type: 'prepayment' | 'standard'
  amount_tzs: string
  status: 'unpaid' | 'paid'
}

function toRelatedInvoice(row: RelatedInvoiceRow | undefined) {
  if (!row) return null
  return { invoiceNo: row.invoice_no, invoiceType: row.invoice_type, amountTzs: Number(row.amount_tzs), status: row.status }
}

/**
 * What makes up one invoice: for a prepayment, the LSM consignment it was
 * raised from; for a standard/settlement invoice, the GPA it settles.
 * Either way, also surfaces the invoice on the other end of an
 * applied_to_invoice_id relationship (in whichever direction applies) and
 * the interface-table row tracking its actual payment.
 */
router.get('/:id', async (req, res) => {
  const row = await invoicesQuery().where('i.id', req.params.id).first()
  if (!row) {
    res.status(404).json({ message: 'Invoice not found' })
    return
  }

  const [consignment, agreement, appliedToInvoice, appliedByInvoice, paymentInstruction] = await Promise.all([
    row.consignment_id
      ? db('lsm_consignments as c')
          .join('transportation_permits as p', 'c.permit_id', 'p.id')
          .join('mineral_types as mt', 'c.mineral_type_id', 'mt.id')
          .where('c.id', row.consignment_id)
          .select(
            'p.permit_no',
            'mt.name as mineral_type_name',
            'c.weight_grams',
            'c.price_per_gram_tzs',
            'c.total_value_tzs',
          )
          .first()
      : null,
    row.agreement_id
      ? db('gold_purchase_agreements as a')
          .join('refinery_results as res', 'a.result_id', 'res.id')
          .where('a.id', row.agreement_id)
          .select(
            'a.id',
            'a.agreement_no',
            'a.stage',
            'res.fine_weight_grams',
            'res.purity_percent',
            'res.total_value_tzs',
          )
          .first()
      : null,
    row.applied_to_invoice_id
      ? (db('invoices')
          .where({ id: row.applied_to_invoice_id })
          .select('invoice_no', 'invoice_type', 'amount_tzs', 'status')
          .first() as Promise<RelatedInvoiceRow | undefined>)
      : undefined,
    db('invoices')
      .where({ applied_to_invoice_id: row.id })
      .select('invoice_no', 'invoice_type', 'amount_tzs', 'status')
      .first() as Promise<RelatedInvoiceRow | undefined>,
    db('payment_instructions').where({ invoice_id: row.id }).first(),
  ])

  res.json({
    ...toInvoice(row),
    consignment: consignment
      ? {
          permitNo: consignment.permit_no,
          mineralTypeName: consignment.mineral_type_name,
          weightGrams: Number(consignment.weight_grams),
          pricePerGramTzs: Number(consignment.price_per_gram_tzs),
          totalValueTzs: Number(consignment.total_value_tzs),
        }
      : null,
    agreement: agreement
      ? {
          id: agreement.id,
          agreementNo: agreement.agreement_no,
          stage: agreement.stage,
          fineWeightGrams: Number(agreement.fine_weight_grams),
          purityPercent: Number(agreement.purity_percent),
          totalValueTzs: agreement.total_value_tzs === null ? null : Number(agreement.total_value_tzs),
        }
      : null,
    appliedToInvoice: toRelatedInvoice(appliedToInvoice),
    appliedByInvoice: toRelatedInvoice(appliedByInvoice),
    paymentInstruction: paymentInstruction
      ? {
          status: paymentInstruction.status,
          amountTzs: Number(paymentInstruction.amount_tzs),
          bankName: paymentInstruction.bank_name,
          branchName: paymentInstruction.branch_name,
          accountNo: paymentInstruction.account_no,
          externalReference: paymentInstruction.external_reference,
          paidDate: paymentInstruction.paid_date,
        }
      : null,
  })
})

export default router
