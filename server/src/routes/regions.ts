import { Router } from 'express'
import { nextId } from '../lib/db.js'
import { db } from '../lib/knex.js'

const router = Router()

interface RegionRow {
  id: string
  name: string
  created_at: Date
}

interface DistrictRow {
  id: string
  region_id: string
  name: string
  created_at: Date
}

function toRegion(row: RegionRow, districts: DistrictRow[]) {
  return {
    id: row.id,
    name: row.name,
    createdAt: row.created_at,
    districts: districts.map((d) => ({ id: d.id, name: d.name })),
  }
}

router.get('/', async (_req, res) => {
  const regions = await db<RegionRow>('regions').orderBy('name', 'asc')
  const districts = regions.length
    ? await db<DistrictRow>('districts')
        .whereIn(
          'region_id',
          regions.map((r) => r.id),
        )
        .orderBy('name', 'asc')
    : []
  res.json(regions.map((r) => toRegion(r, districts.filter((d) => d.region_id === r.id))))
})

router.get('/:id', async (req, res) => {
  const region = await db<RegionRow>('regions').where({ id: req.params.id }).first()
  if (!region) {
    res.status(404).json({ message: 'Region not found' })
    return
  }
  const districts = await db<DistrictRow>('districts')
    .where({ region_id: region.id })
    .orderBy('name', 'asc')
  res.json(toRegion(region, districts))
})

router.post('/', async (req, res) => {
  const { name } = req.body ?? {}
  if (typeof name !== 'string' || !name.trim()) {
    res.status(400).json({ message: 'Region name is required' })
    return
  }

  const existing = await db<RegionRow>('regions')
    .whereRaw('LOWER(??) = ?', ['name', name.trim().toLowerCase()])
    .first()
  if (existing) {
    res.status(409).json({ message: 'A region with this name already exists' })
    return
  }

  const region: RegionRow = { id: nextId(), name: name.trim(), created_at: new Date() }
  await db('regions').insert(region)
  res.status(201).json(toRegion(region, []))
})

router.post('/:id/districts', async (req, res) => {
  const region = await db<RegionRow>('regions').where({ id: req.params.id }).first()
  if (!region) {
    res.status(404).json({ message: 'Region not found' })
    return
  }

  const { name } = req.body ?? {}
  if (typeof name !== 'string' || !name.trim()) {
    res.status(400).json({ message: 'District name is required' })
    return
  }

  const existing = await db<DistrictRow>('districts')
    .where({ region_id: region.id })
    .whereRaw('LOWER(??) = ?', ['name', name.trim().toLowerCase()])
    .first()
  if (existing) {
    res.status(409).json({ message: 'This region already has a district with that name' })
    return
  }

  const district: DistrictRow = {
    id: nextId(),
    region_id: region.id,
    name: name.trim(),
    created_at: new Date(),
  }
  await db('districts').insert(district)
  res.status(201).json({ id: district.id, name: district.name })
})

export default router
