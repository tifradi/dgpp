import { Router } from 'express'
import { postLedgerEntry } from '../lib/ledger.js'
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

/**
 * Pays an invoice - posts the offsetting DEBIT ledger entry. Rejects if
 * already paid, which is the duplicate-payment guard.
 */
router.post('/:id/pay', async (req, res) => {
  const invoice = await db('invoices').where({ id: req.params.id }).first()
  if (!invoice) {
    res.status(404).json({ message: 'Invoice not found' })
    return
  }
  if (invoice.status === 'paid') {
    res.status(409).json({ message: 'This invoice has already been paid' })
    return
  }

  const { paidDate, paymentReference } = req.body ?? {}
  if (typeof paidDate !== 'string' || !paidDate.trim() || Number.isNaN(Date.parse(paidDate))) {
    res.status(400).json({ message: 'A valid payment date is required' })
    return
  }

  await db.transaction(async (trx) => {
    await trx('invoices').where({ id: req.params.id }).update({
      status: 'paid',
      paid_date: paidDate,
      payment_reference: typeof paymentReference === 'string' && paymentReference.trim() ? paymentReference.trim() : null,
    })
    await postLedgerEntry(trx, {
      sellerId: invoice.seller_id,
      transactionDate: paidDate,
      description: `${invoice.invoice_type === 'prepayment' ? 'Prepayment' : 'Standard'} invoice ${invoice.invoice_no} paid`,
      reference: invoice.invoice_no,
      amountDr: Number(invoice.amount_tzs),
      invoiceId: invoice.id,
    })
  })

  const row = await invoicesQuery().where('i.id', req.params.id).first()
  res.json(toInvoice(row as InvoiceRow))
})

export default router
