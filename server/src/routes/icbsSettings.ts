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
const COUNTERS = ['next_batch_no', 'next_payment_id'] as const

async function toResponse(row: IcbsSettingsRow) {
  const values = Object.fromEntries(FIELDS.map((f) => [toCamel(f), row[f] ?? '']))
  const updatedBy = row.updated_by_user_id
    ? await db('users').where({ id: row.updated_by_user_id }).first('name')
    : undefined
  return {
    enabled: Boolean(Number(row.enabled)),
    ...values,
    nextBatchNo: row.next_batch_no == null ? null : Number(row.next_batch_no),
    nextPaymentId: row.next_payment_id == null ? null : Number(row.next_payment_id),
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
    if (!value) {
      res.status(400).json({ message: `${toCamel(f)} is required` })
      return
    }
    if (value.length > ICBS_SETTING_FIELDS[f].max) {
      res.status(400).json({ message: `${toCamel(f)} can be at most ${ICBS_SETTING_FIELDS[f].max} characters` })
      return
    }
    update[f] = value
  }

  // Optional starting numbers; blank = continue after the highest in iCBS.
  for (const c of COUNTERS) {
    const raw = body[toCamel(c)]
    if (raw === undefined) continue
    if (raw === null || raw === '') {
      update[c] = null
      continue
    }
    const n = Number(raw)
    if (!Number.isSafeInteger(n) || n < 1) {
      res.status(400).json({ message: `${toCamel(c)} must be a whole number of at least 1` })
      return
    }
    update[c] = n
  }

  if (body.enabled !== undefined) {
    if (typeof body.enabled !== 'boolean') {
      res.status(400).json({ message: 'enabled must be true or false' })
      return
    }
    if (body.enabled) {
      const merged = { ...(await getIcbsSettings()), ...update } as IcbsSettingsRow
      const missing = missingIcbsSettings(merged)
      if (missing.length) {
        res.status(400).json({ message: `Fill in every required field before switching on: ${missing.map(toCamel).join(', ')}` })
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
