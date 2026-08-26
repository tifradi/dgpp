import { Router } from 'express'
import { nextId } from '../lib/db.js'
import { db } from '../lib/knex.js'

const router = Router()

interface GoldHoldingRow {
  id: string
  custodian_id: string
  quantity_grams: string
  value_tzs: string | null
  recorded_at: string
  notes: string | null
  created_at: Date
  custodian_type: string
  country_name: string | null
  institution_name: string | null
}

function holdingsQuery() {
  return db<GoldHoldingRow>('gold_holdings as g')
    .join('custodians as c', 'g.custodian_id', 'c.id')
    .leftJoin('countries as co', 'c.country_id', 'co.id')
    .leftJoin('custodian_institutions as i', 'c.institution_id', 'i.id')
    .select(
      'g.id',
      'g.custodian_id',
      'g.quantity_grams',
      'g.value_tzs',
      'g.recorded_at',
      'g.notes',
      'g.created_at',
      'c.type as custodian_type',
      'co.name as country_name',
      'i.name as institution_name',
    )
}

function toHolding(row: GoldHoldingRow) {
  const custodianName =
    row.institution_name && row.country_name
      ? `${row.institution_name}, ${row.country_name}`
      : (row.institution_name ?? row.country_name ?? '')
  return {
    id: row.id,
    custodianId: row.custodian_id,
    custodianName,
    quantityGrams: Number(row.quantity_grams),
    valueTzs: row.value_tzs === null ? null : Number(row.value_tzs),
    recordedAt: row.recorded_at,
    notes: row.notes,
    createdAt: row.created_at,
  }
}

router.get('/', async (_req, res) => {
  const holdings = await holdingsQuery().orderBy('g.recorded_at', 'desc')
  res.json(holdings.map(toHolding))
})

router.post('/', async (req, res) => {
  const { custodianId, quantityGrams, valueTzs, recordedAt, notes } = req.body ?? {}

  if (typeof custodianId !== 'string' || !custodianId.trim()) {
    res.status(400).json({ message: 'A custodian is required' })
    return
  }
  const custodian = await db('custodians').where({ id: custodianId }).first()
  if (!custodian) {
    res.status(400).json({ message: 'Selected custodian does not exist' })
    return
  }

  const quantity = Number(quantityGrams)
  if (!Number.isFinite(quantity) || quantity <= 0) {
    res.status(400).json({ message: 'Quantity (grams) must be a positive number' })
    return
  }

  let value: number | null = null
  if (valueTzs !== undefined && valueTzs !== null && valueTzs !== '') {
    value = Number(valueTzs)
    if (!Number.isFinite(value) || value < 0) {
      res.status(400).json({ message: 'Value (TZS) must be a non-negative number' })
      return
    }
  }

  if (typeof recordedAt !== 'string' || !recordedAt.trim() || Number.isNaN(Date.parse(recordedAt))) {
    res.status(400).json({ message: 'A valid recorded date is required' })
    return
  }

  const holding = {
    id: nextId(),
    custodian_id: custodianId,
    quantity_grams: quantity,
    value_tzs: value,
    recorded_at: recordedAt,
    notes: typeof notes === 'string' && notes.trim() ? notes.trim() : null,
    created_at: new Date(),
  }
  await db('gold_holdings').insert(holding)

  const row = await holdingsQuery().where('g.id', holding.id).first()
  res.status(201).json(toHolding(row as GoldHoldingRow))
})

export default router
