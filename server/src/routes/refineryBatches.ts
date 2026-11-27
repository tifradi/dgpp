import { Router, type Request } from 'express'
import { nextId } from '../lib/db.js'
import { bulkInsert } from '../lib/bulkInsert.js'
import { db } from '../lib/knex.js'
import { hasGlobalAccess, isRefineryScoped } from '../lib/scope.js'

const router = Router()

/**
 * Whether the given batch falls outside req.user's location scope. Fails
 * closed: a user holding neither a global role nor Refinery
 * Receiving/Results - e.g. an account with no role assigned yet - sees
 * nothing, rather than falling through to unfiltered access.
 */
function batchOutOfScope(req: Request, batch: { refinery_id: string }): boolean {
  if (hasGlobalAccess(req.user)) return false
  if (isRefineryScoped(req)) return batch.refinery_id !== req.user!.refineryId
  return true
}

interface BatchRow {
  id: string
  batch_ref: string
  refinery_id: string
  refinery_name: string
  seller_id: string
  seller_name: string
  seller_type: 'ASM' | 'LSM'
  gold_type: string | null
  received_weight_grams: string
  received_at: string
  reference: string | null
  received_time: string | null
  brought_by_name: string | null
  witness_name: string | null
  refinery_representative_name: string | null
  status: string
  created_at: Date
}

interface PermitSummaryRow {
  id: string
  permit_no: string
  holder_name: string
  net_weight_kg: string
  mineral_type_id: string
  mineral_type_name: string
  witnessed_gross_weight_grams: string | null
  witnessed_net_weight_grams: string | null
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

interface ItemRow {
  id: string
  result_id: string
  permit_id: string | null
  permit_no: string | null
  mineral_type_id: string
  mineral_type_name: string
  melted_weight_grams: string
  purity_percent: string
  price_per_gram_tzs: string | null
  fine_weight_grams: string
  total_value_tzs: string | null
}

function toItem(row: ItemRow) {
  return {
    id: row.id,
    resultId: row.result_id,
    permitId: row.permit_id,
    permitNo: row.permit_no,
    mineralTypeId: row.mineral_type_id,
    mineralTypeName: row.mineral_type_name,
    meltedWeightGrams: Number(row.melted_weight_grams),
    purityPercent: Number(row.purity_percent),
    pricePerGramTzs: row.price_per_gram_tzs === null ? null : Number(row.price_per_gram_tzs),
    fineWeightGrams: Number(row.fine_weight_grams),
    totalValueTzs: row.total_value_tzs === null ? null : Number(row.total_value_tzs),
  }
}

async function getItemsByResult(resultIds: string[]): Promise<Map<string, ReturnType<typeof toItem>[]>> {
  if (resultIds.length === 0) return new Map()
  const rows = await db<ItemRow>('refinery_result_items as i')
    .join('mineral_types as mt', 'i.mineral_type_id', 'mt.id')
    .leftJoin('transportation_permits as p', 'i.permit_id', 'p.id')
    .whereIn('i.result_id', resultIds)
    .select('i.*', 'mt.name as mineral_type_name', 'p.permit_no')
    // Ordered by permit first so the client can group each permit's items
    // into a contiguous, row-spanned block - items within the same POST can
    // share an identical created_at timestamp, which would otherwise leave
    // their relative order (and therefore the grouping) undefined.
    .orderBy(['i.result_id', 'i.permit_id', 'i.created_at'])

  const map = new Map<string, ReturnType<typeof toItem>[]>()
  for (const row of rows) {
    const list = map.get(row.result_id) ?? []
    list.push(toItem(row))
    map.set(row.result_id, list)
  }
  return map
}

function batchesQuery() {
  return db<BatchRow>('refinery_batches as b')
    .join('refineries as r', 'b.refinery_id', 'r.id')
    .join('sellers as s', 'b.seller_id', 's.id')
    .select('b.*', 'r.name as refinery_name', 's.name as seller_name', 's.seller_type')
}

function toBatch(row: BatchRow, permitNos: string[]) {
  return {
    id: row.id,
    batchRef: row.batch_ref,
    refineryId: row.refinery_id,
    refineryName: row.refinery_name,
    sellerId: row.seller_id,
    sellerName: row.seller_name,
    sellerType: row.seller_type,
    goldType: row.gold_type,
    receivedWeightGrams: Number(row.received_weight_grams),
    receivedAt: row.received_at,
    reference: row.reference,
    receivedTime: row.received_time,
    broughtByName: row.brought_by_name,
    witnessName: row.witness_name,
    refineryRepresentativeName: row.refinery_representative_name,
    status: row.status,
    permitCount: permitNos.length,
    permitNos,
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

router.get('/', async (req, res) => {
  if (!hasGlobalAccess(req.user) && !isRefineryScoped(req)) {
    res.json([])
    return
  }
  let query = batchesQuery()
  if (isRefineryScoped(req)) {
    query = query.where('b.refinery_id', req.user!.refineryId)
  }
  const batches = await query.orderBy('b.created_at', 'desc')
  const permitRows = batches.length
    ? await db('refinery_batch_permits as rbp')
        .join('transportation_permits as p', 'rbp.permit_id', 'p.id')
        .whereIn(
          'rbp.batch_id',
          batches.map((b) => b.id),
        )
        .select('rbp.batch_id', 'p.permit_no')
        .orderBy('p.permit_no', 'asc')
    : []
  const permitNosByBatch = new Map<string, string[]>()
  for (const row of permitRows) {
    const list = permitNosByBatch.get(row.batch_id) ?? []
    list.push(row.permit_no as string)
    permitNosByBatch.set(row.batch_id, list)
  }
  res.json(batches.map((b) => toBatch(b, permitNosByBatch.get(b.id) ?? [])))
})

router.get('/:id', async (req, res) => {
  const batchRow = await batchesQuery().where('b.id', req.params.id).first()
  if (!batchRow || batchOutOfScope(req, batchRow)) {
    res.status(404).json({ message: 'Refinery batch not found' })
    return
  }
  const permits = await db<PermitSummaryRow>('refinery_batch_permits as rbp')
    .join('transportation_permits as p', 'rbp.permit_id', 'p.id')
    .join('mineral_types as mt', 'p.mineral_type_id', 'mt.id')
    .where('rbp.batch_id', req.params.id)
    .select(
      'p.id',
      'p.permit_no',
      'p.holder_name',
      'p.net_weight_kg',
      'p.mineral_type_id',
      'mt.name as mineral_type_name',
      'rbp.witnessed_gross_weight_grams',
      'rbp.witnessed_net_weight_grams',
    )
  const results = await db<ResultRow>('refinery_results')
    .where({ batch_id: req.params.id })
    .orderBy('created_at', 'desc')
  const itemsByResult = await getItemsByResult(results.map((r) => r.id))
  const agreementRows = results.length
    ? await db('gold_purchase_agreements')
        .whereIn('result_id', results.map((r) => r.id))
        .select('id', 'result_id')
    : []
  const agreementByResult = new Map(agreementRows.map((a) => [a.result_id, a.id as string]))
  const standardInvoiceRows = agreementRows.length
    ? await db('invoices')
        .whereIn('agreement_id', agreementRows.map((a) => a.id))
        .where('invoice_type', 'standard')
        .select('agreement_id')
    : []
  const agreementIdsWithStandardInvoice = new Set(standardInvoiceRows.map((i) => i.agreement_id))

  res.json({
    ...toBatch(
      batchRow,
      permits.map((p) => p.permit_no),
    ),
    permits: permits.map((p) => ({
      id: p.id,
      permitNo: p.permit_no,
      holderName: p.holder_name,
      netWeightKg: Number(p.net_weight_kg),
      mineralTypeId: p.mineral_type_id,
      mineralTypeName: p.mineral_type_name,
      witnessedGrossWeightGrams: p.witnessed_gross_weight_grams === null ? null : Number(p.witnessed_gross_weight_grams),
      witnessedNetWeightGrams: p.witnessed_net_weight_grams === null ? null : Number(p.witnessed_net_weight_grams),
    })),
    results: results.map((r) => {
      const agreementId = agreementByResult.get(r.id) ?? null
      return {
        ...toResult(r),
        items: itemsByResult.get(r.id) ?? [],
        hasAgreement: agreementId !== null,
        agreementId,
        hasStandardInvoice: agreementId !== null && agreementIdsWithStandardInvoice.has(agreementId),
      }
    }),
  })
})

interface ItemInput {
  permitId: string
  witnessedGrossWeightGrams: number
  witnessedNetWeightGrams: number
}

router.post('/', async (req, res) => {
  const {
    batchRef,
    reference,
    refineryId,
    sellerId,
    receivedAt,
    receivedTime,
    broughtByName,
    witnessName,
    refineryRepresentativeName,
    items,
  } = req.body ?? {}

  if (typeof batchRef !== 'string' || !batchRef.trim()) {
    res.status(400).json({ message: 'Receipt No. is required' })
    return
  }
  if (typeof reference !== 'string' || !reference.trim()) {
    res.status(400).json({ message: 'Reference is required' })
    return
  }
  if (typeof refineryId !== 'string' || !refineryId.trim()) {
    res.status(400).json({ message: 'Refinery is required' })
    return
  }
  if (!(req.user?.roles ?? []).includes('Refinery Receiving')) {
    res.status(403).json({ message: 'Only Refinery Receiving staff can record a receiving' })
    return
  }
  if (req.user?.refineryId !== refineryId) {
    res.status(403).json({ message: 'You can only receive shipments for your own refinery' })
    return
  }
  if (typeof sellerId !== 'string' || !sellerId.trim()) {
    res.status(400).json({ message: 'Received from (seller) is required' })
    return
  }
  if (typeof receivedAt !== 'string' || !receivedAt.trim() || Number.isNaN(Date.parse(receivedAt))) {
    res.status(400).json({ message: 'A valid received date is required' })
    return
  }
  if (typeof receivedTime !== 'string' || !receivedTime.trim()) {
    res.status(400).json({ message: 'Received time is required' })
    return
  }
  if (typeof broughtByName !== 'string' || !broughtByName.trim()) {
    res.status(400).json({ message: 'Person who brought the items is required' })
    return
  }
  if (typeof witnessName !== 'string' || !witnessName.trim()) {
    res.status(400).json({ message: 'Mining Commissioner witnessing receipt is required' })
    return
  }
  if (typeof refineryRepresentativeName !== 'string' || !refineryRepresentativeName.trim()) {
    res.status(400).json({ message: 'Refinery representative is required' })
    return
  }

  const rawItems: unknown[] = Array.isArray(items) ? items : []
  if (rawItems.length === 0) {
    res.status(400).json({ message: 'At least one transportation permit must be consolidated into this batch' })
    return
  }
  const itemList: ItemInput[] = []
  for (const raw of rawItems) {
    const item = raw as Record<string, unknown>
    if (typeof item.permitId !== 'string' || !item.permitId.trim()) {
      res.status(400).json({ message: 'Each item requires a permit' })
      return
    }
    const gross = Number(item.witnessedGrossWeightGrams)
    const net = Number(item.witnessedNetWeightGrams)
    if (!Number.isFinite(gross) || gross <= 0) {
      res.status(400).json({ message: 'Witnessed gross weight (grams) must be a positive number for every item' })
      return
    }
    if (!Number.isFinite(net) || net <= 0) {
      res.status(400).json({ message: 'Witnessed net weight (grams) must be a positive number for every item' })
      return
    }
    if (net > gross) {
      res.status(400).json({ message: 'Witnessed net weight cannot exceed the witnessed gross weight' })
      return
    }
    itemList.push({ permitId: item.permitId, witnessedGrossWeightGrams: gross, witnessedNetWeightGrams: net })
  }
  const permitIdList = itemList.map((i) => i.permitId)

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
    .whereRaw('LOWER(??) = ?', ['batch_ref', batchRef.trim().toLowerCase()])
    .first()
  if (existingRef) {
    res.status(409).json({ message: 'A batch with this reference already exists' })
    return
  }

  const totalNetWeight = itemList.reduce((sum, i) => sum + i.witnessedNetWeightGrams, 0)

  const batchId = nextId()
  await db.transaction(async (trx) => {
    await trx('refinery_batches').insert({
      id: batchId,
      batch_ref: batchRef.trim(),
      reference: reference.trim(),
      refinery_id: refineryId,
      seller_id: sellerId,
      received_weight_grams: totalNetWeight,
      received_at: receivedAt,
      received_time: receivedTime.trim(),
      brought_by_name: broughtByName.trim(),
      witness_name: witnessName.trim(),
      refinery_representative_name: refineryRepresentativeName.trim(),
      status: 'received',
      created_at: new Date(),
    })
    await bulkInsert(trx, 'refinery_batch_permits',
      itemList.map((i) => ({
        id: nextId(),
        batch_id: batchId,
        permit_id: i.permitId,
        witnessed_gross_weight_grams: i.witnessedGrossWeightGrams,
        witnessed_net_weight_grams: i.witnessedNetWeightGrams,
      })),
    )
    await trx('transportation_permits').whereIn('id', permitIdList).update({ status: 'received' })
  })

  const row = await batchesQuery().where('b.id', batchId).first()
  res.status(201).json(
    toBatch(
      row as BatchRow,
      permits.map((p) => p.permit_no as string),
    ),
  )
})

router.post('/:id/results', async (req, res) => {
  const batch = await db('refinery_batches').where({ id: req.params.id }).first()
  if (!batch) {
    res.status(404).json({ message: 'Refinery batch not found' })
    return
  }
  if (!(req.user?.roles ?? []).includes('Refinery Results')) {
    res.status(403).json({ message: 'Only Refinery Results staff can record a result' })
    return
  }
  if (req.user?.refineryId !== batch.refinery_id) {
    res.status(403).json({ message: 'You can only record results for your own refinery' })
    return
  }

  const { decision, resultDate, notes, items } = req.body ?? {}

  if (decision !== 'agreed' && decision !== 'disputed') {
    res.status(400).json({ message: 'Decision must be either "agreed" or "disputed"' })
    return
  }
  if (typeof resultDate !== 'string' || !resultDate.trim() || Number.isNaN(Date.parse(resultDate))) {
    res.status(400).json({ message: 'A valid result date is required' })
    return
  }
  const itemList: unknown[] = Array.isArray(items) ? items : []
  if (itemList.length === 0) {
    res.status(400).json({ message: 'At least one mineral item is required' })
    return
  }

  // A permit can have more than one item (melting it can reveal more than
  // one mineral) but every item must belong to one of this batch's own
  // permits - not just any permit in the system.
  const batchPermitIds = new Set(
    (await db('refinery_batch_permits').where({ batch_id: req.params.id }).select('permit_id')).map(
      (r) => r.permit_id as string,
    ),
  )

  type ParsedItem = {
    permitId: string
    mineralTypeId: string
    meltedWeightGrams: number
    purityPercent: number
    pricePerGramTzs: number
    fineWeightGrams: number
    totalValueTzs: number
  }
  const parsedItems: ParsedItem[] = []

  for (const raw of itemList) {
    const item = raw as Record<string, unknown>
    const permitId = item.permitId
    if (typeof permitId !== 'string' || !permitId.trim() || !batchPermitIds.has(permitId)) {
      res.status(400).json({ message: 'Each item must belong to one of this batch\'s own permits' })
      return
    }
    const mineralTypeId = item.mineralTypeId
    if (typeof mineralTypeId !== 'string' || !mineralTypeId.trim()) {
      res.status(400).json({ message: 'Each item requires a mineral type' })
      return
    }
    const melted = Number(item.meltedWeightGrams)
    if (!Number.isFinite(melted) || melted <= 0) {
      res.status(400).json({ message: 'Melted weight (grams) must be a positive number for every item' })
      return
    }
    const purity = Number(item.purityPercent)
    if (!Number.isFinite(purity) || purity <= 0 || purity > 100) {
      res.status(400).json({ message: 'Purity (%) must be between 0 and 100 for every item' })
      return
    }
    const mineralType = await db('mineral_types').where({ id: mineralTypeId }).first()
    if (!mineralType) {
      res.status(400).json({ message: 'Selected mineral type does not exist' })
      return
    }

    // Price always comes from the mineral price list, never a figure typed
    // in by the refinery officer - if none is on file for this date they
    // must ask an administrator to set one before the result can be recorded.
    const priceRow = await db('mineral_prices')
      .where({ mineral_type_id: mineralTypeId, price_date: resultDate })
      .first()
    if (!priceRow) {
      res.status(400).json({
        message: `No price on file for ${mineralType.name} on ${resultDate}. Ask an administrator to set one in Mineral Prices before recording this result.`,
      })
      return
    }
    const price = Number(priceRow.price_per_gram_tzs)

    const fineWeight = melted * (purity / 100)
    const totalValue = fineWeight * price

    parsedItems.push({
      permitId,
      mineralTypeId,
      meltedWeightGrams: melted,
      purityPercent: purity,
      pricePerGramTzs: price,
      fineWeightGrams: fineWeight,
      totalValueTzs: totalValue,
    })
  }

  const primary = parsedItems[0]
  const result = {
    id: nextId(),
    batch_id: req.params.id,
    melted_weight_grams: parsedItems.reduce((sum, i) => sum + i.meltedWeightGrams, 0),
    purity_percent: primary.purityPercent,
    fine_weight_grams: parsedItems.reduce((sum, i) => sum + i.fineWeightGrams, 0),
    price_per_gram_tzs: primary.pricePerGramTzs,
    total_value_tzs: parsedItems.reduce((sum, i) => sum + i.totalValueTzs, 0),
    decision,
    result_date: resultDate,
    notes: typeof notes === 'string' && notes.trim() ? notes.trim() : null,
    created_at: new Date(),
  }

  await db.transaction(async (trx) => {
    await trx('refinery_results').insert(result)
    await bulkInsert(trx, 'refinery_result_items',
      parsedItems.map((i) => ({
        id: nextId(),
        result_id: result.id,
        permit_id: i.permitId,
        mineral_type_id: i.mineralTypeId,
        melted_weight_grams: i.meltedWeightGrams,
        purity_percent: i.purityPercent,
        price_per_gram_tzs: i.pricePerGramTzs,
        fine_weight_grams: i.fineWeightGrams,
        total_value_tzs: i.totalValueTzs,
        created_at: new Date(),
      })),
    )
    await trx('refinery_batches')
      .where({ id: req.params.id })
      .update({ status: decision === 'agreed' ? 'agreed' : 'disputed' })
  })

  const row = await db<ResultRow>('refinery_results').where({ id: result.id }).first()
  const itemsByResult = await getItemsByResult([result.id])
  res.status(201).json({ ...toResult(row as ResultRow), items: itemsByResult.get(result.id) ?? [] })
})

export default router
