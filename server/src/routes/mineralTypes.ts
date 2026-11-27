import { Router } from 'express'
import { nextId } from '../lib/db.js'
import { db } from '../lib/knex.js'

const router = Router()

interface MineralTypeRow {
  id: string
  name: string
  status: string
  created_at: Date
}

function toMineralType(row: MineralTypeRow) {
  return { id: row.id, name: row.name, status: row.status, createdAt: row.created_at }
}

router.get('/', async (_req, res) => {
  const types = await db<MineralTypeRow>('mineral_types').orderBy('name', 'asc')
  res.json(types.map(toMineralType))
})

router.post('/', async (req, res) => {
  const { name } = req.body ?? {}
  if (typeof name !== 'string' || !name.trim()) {
    res.status(400).json({ message: 'Mineral type name is required' })
    return
  }

  const existing = await db<MineralTypeRow>('mineral_types')
    .whereRaw('LOWER(??) = ?', ['name', name.trim().toLowerCase()])
    .first()
  if (existing) {
    res.status(409).json({ message: 'A mineral type with this name already exists' })
    return
  }

  const type: MineralTypeRow = { id: nextId(), name: name.trim(), status: 'active', created_at: new Date() }
  await db('mineral_types').insert(type)
  res.status(201).json(toMineralType(type))
})

/** Idempotent soft delete. */
router.delete('/:id', async (req, res) => {
  const existing = await db<MineralTypeRow>('mineral_types').where({ id: req.params.id }).first()
  if (!existing) {
    res.status(404).json({ message: 'Mineral type not found' })
    return
  }
  await db('mineral_types').where({ id: req.params.id }).update({ status: 'inactive' })
  const row = await db<MineralTypeRow>('mineral_types').where({ id: req.params.id }).first()
  res.json(toMineralType(row as MineralTypeRow))
})

router.post('/:id/activate', async (req, res) => {
  const existing = await db<MineralTypeRow>('mineral_types').where({ id: req.params.id }).first()
  if (!existing) {
    res.status(404).json({ message: 'Mineral type not found' })
    return
  }
  await db('mineral_types').where({ id: req.params.id }).update({ status: 'active' })
  const row = await db<MineralTypeRow>('mineral_types').where({ id: req.params.id }).first()
  res.json(toMineralType(row as MineralTypeRow))
})

export default router
