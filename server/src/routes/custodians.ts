import { Router } from 'express'
import { nextId } from '../lib/db.js'
import { db } from '../lib/knex.js'

const router = Router()

type CustodianType = 'country' | 'institution' | 'institution_country'

interface CustodianRow {
  id: string
  type: string
  country_id: string | null
  country_name: string | null
  institution_id: string | null
  institution_name: string | null
  created_at: Date
}

function custodiansQuery() {
  return db<CustodianRow>('custodians as c')
    .leftJoin('countries as co', 'c.country_id', 'co.id')
    .leftJoin('custodian_institutions as i', 'c.institution_id', 'i.id')
    .select(
      'c.id',
      'c.type',
      'c.country_id',
      'c.institution_id',
      'c.created_at',
      'co.name as country_name',
      'i.name as institution_name',
    )
}

function toCustodian(row: CustodianRow) {
  const displayName =
    row.institution_name && row.country_name
      ? `${row.institution_name}, ${row.country_name}`
      : (row.institution_name ?? row.country_name ?? '')
  return {
    id: row.id,
    type: row.type,
    countryId: row.country_id,
    countryName: row.country_name,
    institutionId: row.institution_id,
    institutionName: row.institution_name,
    displayName,
    createdAt: row.created_at,
  }
}

router.get('/', async (_req, res) => {
  const custodians = await custodiansQuery().orderBy('c.created_at', 'desc')
  res.json(custodians.map(toCustodian))
})

router.post('/', async (req, res) => {
  const { type, countryId, institutionId } = req.body ?? {}

  const validTypes: CustodianType[] = ['country', 'institution', 'institution_country']
  if (typeof type !== 'string' || !validTypes.includes(type as CustodianType)) {
    res.status(400).json({ message: 'A valid custodian type is required' })
    return
  }

  const hasCountry = typeof countryId === 'string' && countryId.trim().length > 0
  const hasInstitution = typeof institutionId === 'string' && institutionId.trim().length > 0

  if (type === 'country' && !hasCountry) {
    res.status(400).json({ message: 'A country is required for this custodian type' })
    return
  }
  if (type === 'institution' && !hasInstitution) {
    res.status(400).json({ message: 'An institution is required for this custodian type' })
    return
  }
  if (type === 'institution_country' && (!hasCountry || !hasInstitution)) {
    res.status(400).json({ message: 'Both an institution and a country are required for this custodian type' })
    return
  }

  if (hasCountry) {
    const country = await db('countries').where({ id: countryId }).first()
    if (!country) {
      res.status(400).json({ message: 'Selected country does not exist' })
      return
    }
  }
  if (hasInstitution) {
    const institution = await db('custodian_institutions').where({ id: institutionId }).first()
    if (!institution) {
      res.status(400).json({ message: 'Selected institution does not exist' })
      return
    }
  }

  const custodian = {
    id: nextId(),
    type,
    country_id: type === 'institution' ? null : hasCountry ? countryId : null,
    institution_id: type === 'country' ? null : hasInstitution ? institutionId : null,
    created_at: new Date(),
  }
  await db('custodians').insert(custodian)

  const row = await custodiansQuery().where('c.id', custodian.id).first()
  res.status(201).json(toCustodian(row as CustodianRow))
})

export default router
