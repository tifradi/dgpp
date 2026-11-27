import { Router } from 'express'
import { nextId } from '../lib/db.js'
import { db } from '../lib/knex.js'

const router = Router()

interface MineralMarketRow {
  id: string
  name: string
  status: string
  created_at: Date
}

function toMineralMarket(row: MineralMarketRow) {
  return { id: row.id, name: row.name, status: row.status, createdAt: row.created_at }
}

router.get('/', async (_req, res) => {
  const markets = await db<MineralMarketRow>('mineral_markets').orderBy('name', 'asc')
  res.json(markets.map(toMineralMarket))
})

router.post('/', async (req, res) => {
  const { name } = req.body ?? {}
  if (typeof name !== 'string' || !name.trim()) {
    res.status(400).json({ message: 'Mineral market name is required' })
    return
  }

  const existing = await db<MineralMarketRow>('mineral_markets')
    .whereRaw('LOWER(??) = ?', ['name', name.trim().toLowerCase()])
    .first()
  if (existing) {
    res.status(409).json({ message: 'A mineral market with this name already exists' })
    return
  }

  const market: MineralMarketRow = { id: nextId(), name: name.trim(), status: 'active', created_at: new Date() }
  await db('mineral_markets').insert(market)
  res.status(201).json(toMineralMarket(market))
})

/** Idempotent soft delete (deactivate). */
router.delete('/:id', async (req, res) => {
  const existing = await db<MineralMarketRow>('mineral_markets').where({ id: req.params.id }).first()
  if (!existing) {
    res.status(404).json({ message: 'Mineral market not found' })
    return
  }
  await db('mineral_markets').where({ id: req.params.id }).update({ status: 'inactive' })
  const row = await db<MineralMarketRow>('mineral_markets').where({ id: req.params.id }).first()
  res.json(toMineralMarket(row as MineralMarketRow))
})

router.post('/:id/activate', async (req, res) => {
  const existing = await db<MineralMarketRow>('mineral_markets').where({ id: req.params.id }).first()
  if (!existing) {
    res.status(404).json({ message: 'Mineral market not found' })
    return
  }
  await db('mineral_markets').where({ id: req.params.id }).update({ status: 'active' })
  const row = await db<MineralMarketRow>('mineral_markets').where({ id: req.params.id }).first()
  res.json(toMineralMarket(row as MineralMarketRow))
})

export default router
