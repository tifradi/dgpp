import { Router } from 'express'
import { db } from '../lib/knex.js'
import {
  ICBS_SETTING_FIELDS,
  getIcbsSettings,
  getLastIcbsSync,
  icbsConfigured,
  missingIcbsSettings,
  runIcbsSync,
  testIcbsConnection,
  type IcbsSettingField,
  type IcbsSettingsRow,
} from '../lib/icbs.js'

const router = Router()

// snake_case column <-> camelCase API field.
const toCamel = (f: string) => f.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase())
const FIELDS = Object.keys(ICBS_SETTING_FIELDS) as IcbsSettingField[]

async function toResponse(row: IcbsSettingsRow) {
  const values = Object.fromEntries(FIELDS.map((f) => [toCamel(f), row[f] ?? '']))
  const updatedBy = row.updated_by_user_id
    ? await db('users').where({ id: row.updated_by_user_id }).first('name')
    : undefined
  return {
    enabled: Boolean(Number(row.enabled)),
    ...values,
    missing: missingIcbsSettings(row).map(toCamel),
    connectionConfigured: icbsConfigured,
    lastSync: getLastIcbsSync(),
    updatedAt: row.updated_at,
    updatedByName: updatedBy?.name ?? null,
  }
}

router.get('/', async (_req, res) => {
  res.json(await toResponse(await getIcbsSettings()))
})

router.put('/', async (req, res) => {
  const body = req.body ?? {}
  const update: Record<string, unknown> = {}
  for (const f of FIELDS) {
    const raw = body[toCamel(f)]
    if (raw === undefined) continue
    if (raw !== null && typeof raw !== 'string') {
      res.status(400).json({ message: `${toCamel(f)} must be text` })
      return
    }
    const value = (raw ?? '').trim()
    if (value.length > ICBS_SETTING_FIELDS[f].max) {
      res.status(400).json({ message: `${toCamel(f)} can be at most ${ICBS_SETTING_FIELDS[f].max} characters` })
      return
    }
    update[f] = value || null
  }
  // These two have DB defaults and must never be blank.
  if (update.currency_code === null) update.currency_code = 'TZS'
  if (update.initial_status === null) update.initial_status = 'V'

  if (body.enabled !== undefined) {
    if (typeof body.enabled !== 'boolean') {
      res.status(400).json({ message: 'enabled must be true or false' })
      return
    }
    if (body.enabled) {
      const merged = { ...(await getIcbsSettings()), ...update } as IcbsSettingsRow
      const missing = missingIcbsSettings(merged)
      if (missing.length) {
        res.status(400).json({ message: `Fill in every required code before switching on: ${missing.map(toCamel).join(', ')}` })
        return
      }
    }
    update.enabled = body.enabled
  }

  await db('icbs_settings')
    .where({ id: 'default' })
    .update({ ...update, updated_by_user_id: req.user!.id, updated_at: new Date() })
  res.json(await toResponse(await getIcbsSettings()))
})

/** Checks the iCBS connection and that the interface table is readable. */
router.post('/test-connection', async (_req, res) => {
  res.json(await testIcbsConnection())
})

/** Runs a push + feedback pass now instead of waiting for the next interval. */
router.post('/sync', async (_req, res) => {
  res.json(await runIcbsSync())
})

export default router
