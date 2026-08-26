import { Router } from 'express'
import { nextId } from '../lib/db.js'
import { db } from '../lib/knex.js'

const router = Router()

const PRICE_SETTER_ROLES = ['Administrator', 'Mining Commission Officer']

interface MineralPriceRow {
  id: string
  mineral_type_id: string
  mineral_type_name: string
  price_date: string
  price_per_gram_tzs: string
  created_at: Date
}

function pricesQuery() {
  return db<MineralPriceRow>('mineral_prices as mp')
    .join('mineral_types as mt', 'mp.mineral_type_id', 'mt.id')
    .select('mp.*', 'mt.name as mineral_type_name')
}

function toMineralPrice(row: MineralPriceRow) {
  return {
    id: row.id,
    mineralTypeId: row.mineral_type_id,
    mineralTypeName: row.mineral_type_name,
    priceDate: row.price_date,
    pricePerGramTzs: Number(row.price_per_gram_tzs),
    createdAt: row.created_at,
  }
}

router.get('/', async (req, res) => {
  let query = pricesQuery()
  if (typeof req.query.mineralTypeId === 'string' && req.query.mineralTypeId) {
    query = query.where('mp.mineral_type_id', req.query.mineralTypeId)
  }
  if (typeof req.query.date === 'string' && req.query.date) {
    query = query.where('mp.price_date', req.query.date)
  }
  const prices = await query.orderBy('mp.price_date', 'desc')
  res.json(prices.map(toMineralPrice))
})

/** Upserts - same-day price corrections are expected, not treated as a conflict. */
router.post('/', async (req, res) => {
  if (!(req.user?.roles ?? []).some((r) => PRICE_SETTER_ROLES.includes(r))) {
    res.status(403).json({ message: 'Only an Administrator or Mining Commission Officer can set mineral prices' })
    return
  }

  const { mineralTypeId, priceDate, pricePerGramTzs } = req.body ?? {}
  if (typeof mineralTypeId !== 'string' || !mineralTypeId.trim()) {
    res.status(400).json({ message: 'Mineral type is required' })
    return
  }
  if (typeof priceDate !== 'string' || !priceDate.trim() || Number.isNaN(Date.parse(priceDate))) {
    res.status(400).json({ message: 'A valid price date is required' })
    return
  }
  const price = Number(pricePerGramTzs)
  if (!Number.isFinite(price) || price <= 0) {
    res.status(400).json({ message: 'Price per gram (TZS) must be a positive number' })
    return
  }

  const mineralType = await db('mineral_types').where({ id: mineralTypeId }).first()
  if (!mineralType) {
    res.status(400).json({ message: 'Selected mineral type does not exist' })
    return
  }

  const existing = await db('mineral_prices').where({ mineral_type_id: mineralTypeId, price_date: priceDate }).first()
  if (existing) {
    await db('mineral_prices').where({ id: existing.id }).update({ price_per_gram_tzs: price })
  } else {
    await db('mineral_prices').insert({
      id: nextId(),
      mineral_type_id: mineralTypeId,
      price_date: priceDate,
      price_per_gram_tzs: price,
      created_at: new Date(),
    })
  }

  const row = await pricesQuery()
    .where('mp.mineral_type_id', mineralTypeId)
    .where('mp.price_date', priceDate)
    .first()
  res.status(existing ? 200 : 201).json(toMineralPrice(row as MineralPriceRow))
})

export default router
