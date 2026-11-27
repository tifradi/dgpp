import { Router } from 'express'
import { nextId } from '../lib/db.js'
import { db } from '../lib/knex.js'

const router = Router()

interface MiningLicenseRow {
  id: string
  code: string
  status: string
  created_at: Date
}

function toMiningLicense(row: MiningLicenseRow) {
  return { id: row.id, code: row.code, status: row.status, createdAt: row.created_at }
}

router.get('/', async (_req, res) => {
  const licenses = await db<MiningLicenseRow>('mining_licenses').orderBy('code', 'asc')
  res.json(licenses.map(toMiningLicense))
})

router.post('/', async (req, res) => {
  const { code } = req.body ?? {}
  if (typeof code !== 'string' || !code.trim()) {
    res.status(400).json({ message: 'License code is required' })
    return
  }

  const existing = await db<MiningLicenseRow>('mining_licenses')
    .whereRaw('LOWER(??) = ?', ['code', code.trim().toLowerCase()])
    .first()
  if (existing) {
    res.status(409).json({ message: 'A mining license with this code already exists' })
    return
  }

  const license: MiningLicenseRow = { id: nextId(), code: code.trim(), status: 'active', created_at: new Date() }
  await db('mining_licenses').insert(license)
  res.status(201).json(toMiningLicense(license))
})

/** Idempotent soft delete (deactivate). */
router.delete('/:id', async (req, res) => {
  const existing = await db<MiningLicenseRow>('mining_licenses').where({ id: req.params.id }).first()
  if (!existing) {
    res.status(404).json({ message: 'Mining license not found' })
    return
  }
  await db('mining_licenses').where({ id: req.params.id }).update({ status: 'inactive' })
  const row = await db<MiningLicenseRow>('mining_licenses').where({ id: req.params.id }).first()
  res.json(toMiningLicense(row as MiningLicenseRow))
})

router.post('/:id/activate', async (req, res) => {
  const existing = await db<MiningLicenseRow>('mining_licenses').where({ id: req.params.id }).first()
  if (!existing) {
    res.status(404).json({ message: 'Mining license not found' })
    return
  }
  await db('mining_licenses').where({ id: req.params.id }).update({ status: 'active' })
  const row = await db<MiningLicenseRow>('mining_licenses').where({ id: req.params.id }).first()
  res.json(toMiningLicense(row as MiningLicenseRow))
})

export default router
