import { Router } from 'express'
import { nextId } from '../lib/db.js'
import { db } from '../lib/knex.js'

const router = Router()

interface RefineryRow {
  id: string
  name: string
  address: string | null
  phone: string | null
  email: string | null
  status: string
  created_at: Date
}

function toRefinery(row: RefineryRow) {
  return {
    id: row.id,
    name: row.name,
    address: row.address,
    phone: row.phone,
    email: row.email,
    status: row.status,
    createdAt: row.created_at,
  }
}

router.get('/', async (_req, res) => {
  const refineries = await db<RefineryRow>('refineries').orderBy('name', 'asc')
  res.json(refineries.map(toRefinery))
})

router.post('/', async (req, res) => {
  const { name, address, phone, email } = req.body ?? {}
  if (typeof name !== 'string' || !name.trim()) {
    res.status(400).json({ message: 'Refinery name is required' })
    return
  }

  const existing = await db<RefineryRow>('refineries')
    .whereRaw('LOWER(??) = ?', ['name', name.trim().toLowerCase()])
    .first()
  if (existing) {
    res.status(409).json({ message: 'A refinery with this name already exists' })
    return
  }

  const refinery: RefineryRow = {
    id: nextId(),
    name: name.trim(),
    address: typeof address === 'string' && address.trim() ? address.trim() : null,
    phone: typeof phone === 'string' && phone.trim() ? phone.trim() : null,
    email: typeof email === 'string' && email.trim() ? email.trim() : null,
    status: 'active',
    created_at: new Date(),
  }
  await db('refineries').insert(refinery)
  res.status(201).json(toRefinery(refinery))
})

export default router
