import { Router } from 'express'
import { nextId } from '../lib/db.js'
import { db } from '../lib/knex.js'

const router = Router()

interface BatchRow {
  id: string
  batch_ref: string
  refinery_id: string
  refinery_name: string
  seller_id: string
  seller_name: string
  gold_type: string | null
  received_weight_grams: string
  received_at: string
  status: string
  created_at: Date
}

interface PermitSummaryRow {
  id: string
  permit_no: string
  holder_name: string
  net_weight_kg: string
}

interface ResultRow {
  id: string
  batch_id: string
  melted_weight_grams: string
  purity_percent: string
  fine_weight_grams: string
  price_per_gram_tzs: string | null
  total_value_tzs: string | null
  decision: string
  result_date: string
  notes: string | null
  created_at: Date
}

function batchesQuery() {
  return db<BatchRow>('refinery_batches as b')
    .join('refineries as r', 'b.refinery_id', 'r.id')
    .join('sellers as s', 'b.seller_id', 's.id')
    .select('b.*', 'r.name as refinery_name', 's.name as seller_name')
}

function toBatch(row: BatchRow, permitCount: number) {
  return {
    id: row.id,
    batchRef: row.batch_ref,
    refineryId: row.refinery_id,
    refineryName: row.refinery_name,
    sellerId: row.seller_id,
    sellerName: row.seller_name,
    goldType: row.gold_type,
    receivedWeightGrams: Number(row.received_weight_grams),
    receivedAt: row.received_at,
    status: row.status,
    permitCount,
    createdAt: row.created_at,
  }
}

function toResult(row: ResultRow) {
  return {
    id: row.id,
    batchId: row.batch_id,
    meltedWeightGrams: Number(row.melted_weight_grams),
    purityPercent: Number(row.purity_percent),
    fineWeightGrams: Number(row.fine_weight_grams),
    pricePerGramTzs: row.price_per_gram_tzs === null ? null : Number(row.price_per_gram_tzs),
    totalValueTzs: row.total_value_tzs === null ? null : Number(row.total_value_tzs),
    decision: row.decision,
    resultDate: row.result_date,
    notes: row.notes,
    createdAt: row.created_at,
  }
}

router.get('/', async (_req, res) => {
  const batches = await batchesQuery().orderBy('b.created_at', 'desc')
  const counts = batches.length
    ? await db('refinery_batch_permits')
        .whereIn(
          'batch_id',
          batches.map((b) => b.id),
        )
        .select('batch_id')
        .count<{ batch_id: string; count: string }[]>('id as count')
        .groupBy('batch_id')
    : []
  const countByBatch = new Map(counts.map((c) => [c.batch_id, Number(c.count)]))
  res.json(batches.map((b) => toBatch(b, countByBatch.get(b.id) ?? 0)))
})

router.get('/:id', async (req, res) => {
  const batchRow = await batchesQuery().where('b.id', req.params.id).first()
  if (!batchRow) {
    res.status(404).json({ message: 'Refinery batch not found' })
    return
  }
  const permits = await db<PermitSummaryRow>('refinery_batch_permits as rbp')
    .join('transportation_permits as p', 'rbp.permit_id', 'p.id')
    .where('rbp.batch_id', req.params.id)
    .select('p.id', 'p.permit_no', 'p.holder_name', 'p.net_weight_kg')
  const results = await db<ResultRow>('refinery_results')
    .where({ batch_id: req.params.id })
    .orderBy('created_at', 'desc')

  res.json({
    ...toBatch(batchRow, permits.length),
    permits: permits.map((p) => ({
      id: p.id,
      permitNo: p.permit_no,
      holderName: p.holder_name,
      netWeightKg: Number(p.net_weight_kg),
    })),
    results: results.map(toResult),
  })
})

router.post('/', async (req, res) => {
  const { batchRef, refineryId, sellerId, goldType, receivedWeightGrams, receivedAt, permitIds } = req.body ?? {}

  if (typeof batchRef !== 'string' || !batchRef.trim()) {
    res.status(400).json({ message: 'Batch reference is required' })
    return
  }
  if (typeof refineryId !== 'string' || !refineryId.trim()) {
    res.status(400).json({ message: 'Refinery is required' })
    return
  }
  if (typeof sellerId !== 'string' || !sellerId.trim()) {
    res.status(400).json({ message: 'Seller is required' })
    return
  }
  const weight = Number(receivedWeightGrams)
  if (!Number.isFinite(weight) || weight <= 0) {
    res.status(400).json({ message: 'Received weight (grams) must be a positive number' })
    return
  }
  if (typeof receivedAt !== 'string' || !receivedAt.trim() || Number.isNaN(Date.parse(receivedAt))) {
    res.status(400).json({ message: 'A valid received date is required' })
    return
  }
  const permitIdList: string[] = Array.isArray(permitIds) ? permitIds.filter((p) => typeof p === 'string') : []
  if (permitIdList.length === 0) {
    res.status(400).json({ message: 'At least one transportation permit must be consolidated into this batch' })
    return
  }

  const [refinery, seller, permits] = await Promise.all([
    db('refineries').where({ id: refineryId }).first(),
    db('sellers').where({ id: sellerId }).first(),
    db('transportation_permits').whereIn('id', permitIdList),
  ])
  if (!refinery) {
    res.status(400).json({ message: 'Selected refinery does not exist' })
    return
  }
  if (!seller) {
    res.status(400).json({ message: 'Selected seller does not exist' })
    return
  }
  if (permits.length !== permitIdList.length) {
    res.status(400).json({ message: 'One or more selected permits do not exist' })
    return
  }
  const invalidPermit = permits.find(
    (p) =>
      p.seller_id !== sellerId ||
      p.status !== 'in_transit' ||
      p.destination_type !== 'refinery' ||
      p.refinery_id !== refineryId,
  )
  if (invalidPermit) {
    res.status(400).json({
      message:
        'All selected permits must belong to the chosen seller, be in transit, and have this refinery as their destination',
    })
    return
  }

  const existingRef = await db('refinery_batches')
    .whereRaw('LOWER(batch_ref) = ?', [batchRef.trim().toLowerCase()])
    .first()
  if (existingRef) {
    res.status(409).json({ message: 'A batch with this reference already exists' })
    return
  }

  const batchId = nextId()
  await db.transaction(async (trx) => {
    await trx('refinery_batches').insert({
      id: batchId,
      batch_ref: batchRef.trim(),
      refinery_id: refineryId,
      seller_id: sellerId,
      gold_type: typeof goldType === 'string' && goldType.trim() ? goldType.trim() : null,
      received_weight_grams: weight,
      received_at: receivedAt,
      status: 'received',
      created_at: new Date(),
    })
    await trx('refinery_batch_permits').insert(
      permitIdList.map((permitId) => ({ id: nextId(), batch_id: batchId, permit_id: permitId })),
    )
    await trx('transportation_permits').whereIn('id', permitIdList).update({ status: 'received' })
  })

  const row = await batchesQuery().where('b.id', batchId).first()
  res.status(201).json(toBatch(row as BatchRow, permitIdList.length))
})

router.post('/:id/results', async (req, res) => {
  const batch = await db('refinery_batches').where({ id: req.params.id }).first()
  if (!batch) {
    res.status(404).json({ message: 'Refinery batch not found' })
    return
  }

  const { meltedWeightGrams, purityPercent, fineWeightGrams, pricePerGramTzs, totalValueTzs, decision, resultDate, notes } =
    req.body ?? {}

  const melted = Number(meltedWeightGrams)
  const purity = Number(purityPercent)
  const fine = Number(fineWeightGrams)
  if (!Number.isFinite(melted) || melted <= 0) {
    res.status(400).json({ message: 'Melted weight (grams) must be a positive number' })
    return
  }
  if (!Number.isFinite(purity) || purity <= 0 || purity > 100) {
    res.status(400).json({ message: 'Purity (%) must be between 0 and 100' })
    return
  }
  if (!Number.isFinite(fine) || fine <= 0) {
    res.status(400).json({ message: 'Fine weight (grams) must be a positive number' })
    return
  }
  if (decision !== 'agreed' && decision !== 'disputed') {
    res.status(400).json({ message: 'Decision must be either "agreed" or "disputed"' })
    return
  }
  if (typeof resultDate !== 'string' || !resultDate.trim() || Number.isNaN(Date.parse(resultDate))) {
    res.status(400).json({ message: 'A valid result date is required' })
    return
  }

  const price = pricePerGramTzs === undefined || pricePerGramTzs === null || pricePerGramTzs === '' ? null : Number(pricePerGramTzs)
  const totalValue = totalValueTzs === undefined || totalValueTzs === null || totalValueTzs === '' ? null : Number(totalValueTzs)

  const result = {
    id: nextId(),
    batch_id: req.params.id,
    melted_weight_grams: melted,
    purity_percent: purity,
    fine_weight_grams: fine,
    price_per_gram_tzs: price,
    total_value_tzs: totalValue,
    decision,
    result_date: resultDate,
    notes: typeof notes === 'string' && notes.trim() ? notes.trim() : null,
    created_at: new Date(),
  }

  await db.transaction(async (trx) => {
    await trx('refinery_results').insert(result)
    await trx('refinery_batches')
      .where({ id: req.params.id })
      .update({ status: decision === 'agreed' ? 'agreed' : 'disputed' })
  })

  const row = await db<ResultRow>('refinery_results').where({ id: result.id }).first()
  res.status(201).json(toResult(row as ResultRow))
})

export default router
