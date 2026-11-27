import { Router } from 'express'
import { nextId } from '../lib/db.js'
import { db } from '../lib/knex.js'

const router = Router()

interface RoleRow {
  id: string
  name: string
  description: string | null
  created_at: Date
}

function toRole(row: RoleRow) {
  return { id: row.id, name: row.name, description: row.description ?? '', createdAt: row.created_at }
}

router.get('/', async (_req, res) => {
  const roles = await db<RoleRow>('roles').orderBy('created_at', 'desc')
  res.json(roles.map(toRole))
})

router.post('/', async (req, res) => {
  const { name, description } = req.body ?? {}
  if (typeof name !== 'string' || !name.trim()) {
    res.status(400).json({ message: 'Name is required' })
    return
  }

  const existing = await db<RoleRow>('roles').whereRaw('LOWER(??) = ?', ['name', name.trim().toLowerCase()]).first()
  if (existing) {
    res.status(409).json({ message: 'A role with this name already exists' })
    return
  }

  const role: RoleRow = {
    id: nextId(),
    name: name.trim(),
    description: typeof description === 'string' ? description.trim() : '',
    created_at: new Date(),
  }
  await db('roles').insert(role)
  res.status(201).json(toRole(role))
})

export default router
