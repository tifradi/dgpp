import { Router } from 'express'
import { nextId } from '../lib/db.js'
import { db } from '../lib/knex.js'

const router = Router()

interface InstitutionRow {
  id: string
  name: string
  created_at: Date
}

router.get('/', async (_req, res) => {
  const institutions = await db<InstitutionRow>('custodian_institutions').orderBy('name', 'asc')
  res.json(institutions.map((i) => ({ id: i.id, name: i.name, createdAt: i.created_at })))
})

router.post('/', async (req, res) => {
  const { name } = req.body ?? {}
  if (typeof name !== 'string' || !name.trim()) {
    res.status(400).json({ message: 'Institution name is required' })
    return
  }

  const existing = await db<InstitutionRow>('custodian_institutions')
    .whereRaw('LOWER(??) = ?', ['name', name.trim().toLowerCase()])
    .first()
  if (existing) {
    res.status(409).json({ message: 'An institution with this name already exists' })
    return
  }

  const institution: InstitutionRow = { id: nextId(), name: name.trim(), created_at: new Date() }
  await db('custodian_institutions').insert(institution)
  res.status(201).json({ id: institution.id, name: institution.name, createdAt: institution.created_at })
})

export default router
