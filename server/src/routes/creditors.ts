import { Router } from 'express'
import { db } from '../lib/knex.js'
import { getCreditorBalance } from '../lib/ledger.js'

const router = Router()

interface LedgerRow {
  id: string
  transaction_date: string
  description: string
  reference: string | null
  amount_dr: string | null
  amount_cr: string | null
  created_at: Date
}

/** Over/underpayment per LSM shipment: declared (consignment) value vs. confirmed (agreement) value. */
router.get('/over-under-payment', async (_req, res) => {
  const rows = await db('lsm_consignments as c')
    .join('sellers as s', 'c.seller_id', 's.id')
    .join('transportation_permits as p', 'c.permit_id', 'p.id')
    .leftJoin('refinery_batch_permits as rbp', 'rbp.permit_id', 'p.id')
    .leftJoin('refinery_results as res', 'res.batch_id', 'rbp.batch_id')
    .leftJoin('gold_purchase_agreements as a', 'a.result_id', 'res.id')
    .select(
      'c.id as consignment_id',
      's.id as seller_id',
      's.name as seller_name',
      'p.permit_no',
      'c.total_value_tzs as declared_value_tzs',
      'res.total_value_tzs as confirmed_value_tzs',
      'a.id as agreement_id',
      'a.agreement_no',
    )
    .orderBy('c.created_at', 'desc')

  res.json(
    rows.map((r) => {
      const declared = Number(r.declared_value_tzs)
      const confirmed = r.confirmed_value_tzs === null ? null : Number(r.confirmed_value_tzs)
      return {
        consignmentId: r.consignment_id,
        sellerId: r.seller_id,
        sellerName: r.seller_name,
        permitNo: r.permit_no,
        declaredValueTzs: declared,
        confirmedValueTzs: confirmed,
        varianceTzs: confirmed === null ? null : confirmed - declared,
        agreementId: r.agreement_id,
        agreementNo: r.agreement_no,
      }
    }),
  )
})

router.get('/:sellerId/balance', async (req, res) => {
  const seller = await db('sellers').where({ id: req.params.sellerId }).first()
  if (!seller) {
    res.status(404).json({ message: 'Seller not found' })
    return
  }
  const balance = await getCreditorBalance(req.params.sellerId)
  res.json({ sellerId: req.params.sellerId, balanceTzs: balance })
})

/** The transactions table - date, description, reference, DR, CR, running balance. */
router.get('/:sellerId/ledger', async (req, res) => {
  const seller = await db('sellers').where({ id: req.params.sellerId }).first()
  if (!seller) {
    res.status(404).json({ message: 'Seller not found' })
    return
  }
  const rows = await db<LedgerRow>('creditor_ledger_entries')
    .where('seller_id', req.params.sellerId)
    .orderBy('transaction_date', 'asc')
    .orderBy('created_at', 'asc')

  let running = 0
  const entries = rows.map((r) => {
    const dr = r.amount_dr === null ? null : Number(r.amount_dr)
    const cr = r.amount_cr === null ? null : Number(r.amount_cr)
    running += (cr ?? 0) - (dr ?? 0)
    return {
      id: r.id,
      transactionDate: r.transaction_date,
      description: r.description,
      reference: r.reference,
      amountDr: dr,
      amountCr: cr,
      runningBalanceTzs: running,
    }
  })

  res.json({ sellerId: req.params.sellerId, sellerName: seller.name, balanceTzs: running, entries })
})

export default router
