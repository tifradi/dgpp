import { Router } from 'express'
import { nextId } from '../lib/db.js'
import { db } from '../lib/knex.js'

const router = Router()

interface CountryRow {
  id: string
  name: string
  created_at: Date
}

router.get('/', async (_req, res) => {
  const countries = await db<CountryRow>('countries').orderBy('name', 'asc')
  res.json(countries.map((c) => ({ id: c.id, name: c.name, createdAt: c.created_at })))
})

router.post('/', async (req, res) => {
  const { name } = req.body ?? {}
  if (typeof name !== 'string' || !name.trim()) {
    res.status(400).json({ message: 'Country name is required' })
    return
  }

  const existing = await db<CountryRow>('countries')
    .whereRaw('LOWER(??) = ?', ['name', name.trim().toLowerCase()])
    .first()
  if (existing) {
    res.status(409).json({ message: 'A country with this name already exists' })
    return
  }

  const country: CountryRow = { id: nextId(), name: name.trim(), created_at: new Date() }
  await db('countries').insert(country)
  res.status(201).json({ id: country.id, name: country.name, createdAt: country.created_at })
})

export default router
