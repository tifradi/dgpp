import type { Knex } from 'knex'
import { createKnex, db, envInt, withEzConnectParams } from './knex.js'
import { applyPaymentInstructionFeedback } from '../routes/paymentInstructions.js'

/**
 * Second database: iCBS (Oracle, SYM50 schema). Payment instructions raised
 * in DGPP are copied into iCBS's DGPP_INTERFACE table, iCBS pays them and
 * writes the outcome (TRANSACTION_STATUS, PAYMENT_ID, VALUE_DATE,
 * FEEDBACK_*) back into the same row, which the sync below reads back.
 *
 * Outbox pattern: the local payment_instructions row is created inside the
 * business transaction as before; this worker copies it to iCBS afterwards
 * (a cross-database insert can't share that transaction). A row is only
 * marked pushed once iCBS has it, a failed push is retried on the next run,
 * and AP_REFERENCE is checked first so a retry never inserts a duplicate.
 */

const ICBS_TABLE = (process.env.ICBS_INTERFACE_TABLE ?? 'DGPP_INTERFACE').trim().toUpperCase()
const SYNC_INTERVAL_MS = envInt('ICBS_SYNC_INTERVAL_MS', 60_000)
const BATCH_SIZE = 50

export const icbsConfigured = Boolean(process.env.ICBS_DB_USER && process.env.ICBS_DB_CONNECT_STRING)

export const icbsDb: Knex | null = icbsConfigured
  ? createKnex({
      client: 'oracledb',
      connection: {
        user: process.env.ICBS_DB_USER,
        password: process.env.ICBS_DB_PASSWORD ?? '',
        connectString: withEzConnectParams(process.env.ICBS_DB_CONNECT_STRING as string),
      },
      poolMax: envInt('ICBS_DB_POOL_MAX', 4),
      label: 'icbs',
    })
  : null

// --- Settings ("DGPP setup") ------------------------------------------------

export interface IcbsSettingsRow {
  id: string
  enabled: boolean | number
  dr_business_unit: string | null
  dr_account_code: string | null
  dr_client_no: string | null
  dr_activity_code: string | null
  dr_future_seg: string | null
  cr_business_unit: string | null
  cr_account_code: string | null
  cr_client_no: string | null
  cr_activity_code: string | null
  ben_future_seg: string | null
  payment_method: string | null
  transaction_type: string | null
  source_module: string | null
  ws_id: string | null
  currency_code: string
  initial_status: string
  paid_statuses: string | null
  failed_statuses: string | null
  updated_by_user_id: string | null
  updated_at: Date | null
}

/** Setting fields, their iCBS column width, and whether every interface row needs them. */
export const ICBS_SETTING_FIELDS = {
  dr_business_unit: { max: 6, required: true },
  dr_account_code: { max: 15, required: true },
  dr_client_no: { max: 6, required: true },
  dr_activity_code: { max: 13, required: true },
  dr_future_seg: { max: 6, required: true },
  cr_business_unit: { max: 6, required: true },
  cr_account_code: { max: 15, required: true },
  cr_client_no: { max: 6, required: true },
  cr_activity_code: { max: 13, required: true },
  ben_future_seg: { max: 6, required: true },
  payment_method: { max: 15, required: true },
  transaction_type: { max: 4, required: true },
  source_module: { max: 2, required: true },
  ws_id: { max: 15, required: true },
  currency_code: { max: 3, required: true },
  initial_status: { max: 1, required: true },
  paid_statuses: { max: 50, required: false },
  failed_statuses: { max: 50, required: false },
} as const

export type IcbsSettingField = keyof typeof ICBS_SETTING_FIELDS

export async function getIcbsSettings(): Promise<IcbsSettingsRow> {
  const row = await db<IcbsSettingsRow>('icbs_settings').where({ id: 'default' }).first()
  if (!row) throw new Error('icbs_settings row missing - run the migrations')
  return row
}

export function missingIcbsSettings(s: IcbsSettingsRow): IcbsSettingField[] {
  return (Object.keys(ICBS_SETTING_FIELDS) as IcbsSettingField[]).filter(
    (f) => ICBS_SETTING_FIELDS[f].required && !String(s[f] ?? '').trim(),
  )
}

function statusList(v: string | null): string[] {
  return (v ?? '')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean)
}

// --- Sync state (shown on the setup page) ----------------------------------

export interface IcbsSyncResult {
  ranAt: string
  pushed: number
  pushFailed: number
  completed: number
  failed: number
  skippedReason: string | null
  error: string | null
}

let lastSync: IcbsSyncResult | null = null
let running: Promise<IcbsSyncResult> | null = null

export function getLastIcbsSync() {
  return lastSync
}

// --- Push: DGPP -> iCBS -----------------------------------------------------

interface PendingPushRow {
  id: string
  amount_tzs: string | number
  bank_name: string
  branch_name: string
  account_no: string
  account_holder_name: string
  icbs_push_attempts: number
  invoice_no: string
  invoice_type: 'prepayment' | 'standard'
  agreement_no: string | null
  seller_name: string
  seller_tin: string | null
  bank_code: string | null
  originating_email: string | null
  verifying_email: string | null
}

function today(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** iCBS officer id for a DGPP user: the login part of their email, upper-cased (20-char column). */
function officerCode(email: string | null): string {
  const local = (email ?? '').split('@')[0].trim().toUpperCase()
  return (local || 'DGPP').slice(0, 20)
}

function requireFit(label: string, value: string, max: number): string {
  if (value.length > max) {
    throw new Error(`${label} "${value}" is longer than iCBS allows (${max} characters)`)
  }
  return value
}

export function buildInterfaceRow(s: IcbsSettingsRow, r: PendingPushRow) {
  const date = today()
  const amount = Number(r.amount_tzs)
  const kind = r.invoice_type === 'prepayment' ? 'prepayment' : 'settlement'
  const details = `DGPP ${kind} ${r.invoice_no}${r.agreement_no ? ` / ${r.agreement_no}` : ''} - ${r.seller_name}`
  return {
    DR_BUSINESS_UNIT: s.dr_business_unit,
    DR_ACCOUNT_CODE: s.dr_account_code,
    DR_CLIENT_NO: s.dr_client_no,
    DR_ACTIVITY_CODE: s.dr_activity_code,
    DR_FUTURE_SEG: s.dr_future_seg,
    CR_BUSINESS_UNIT: s.cr_business_unit,
    CR_ACCOUNT_CODE: s.cr_account_code,
    CR_CLIENT_NO: s.cr_client_no,
    CR_ACTIVITY_CODE: s.cr_activity_code,
    BEN_FUTURE_SEG: s.ben_future_seg,
    TRANSACTION_DATE: date,
    VALUE_DATE: date,
    ORIGINATING_OFFICER: officerCode(r.originating_email),
    VERIFYING_OFFICER: officerCode(r.verifying_email ?? r.originating_email),
    CURRENCY_CODE: s.currency_code,
    TRAN_AMT: amount,
    EQUIV_AMT: amount,
    EXCHANGE_RATE: 1,
    // Our key back to the instruction (one instruction per invoice) - never
    // truncated, since a cut-off reference could match the wrong row.
    AP_REFERENCE: requireFit('Invoice number', r.invoice_no, 35),
    AP_REFERENCE_LINE: 1,
    PAYMENT_METHOD: s.payment_method,
    TRANSACTION_TYPE: s.transaction_type,
    SOURCE_MODULE: s.source_module,
    TRANSACTION_STATUS: s.initial_status,
    WS_ID: s.ws_id,
    BEN_BANK: r.bank_code,
    BEN_BRANCH: r.branch_name.slice(0, 31).trim(),
    // Never truncate an account number - fail loudly instead.
    BEN_ACCOUNT: requireFit('Account number', r.account_no.trim(), 20),
    BEN_ACCT_NAME: r.account_holder_name.slice(0, 80).trim(),
    PAYMENT_DETAILS: details.slice(0, 140).trim(),
    VENDOR_NUM: r.seller_tin ? r.seller_tin.slice(0, 20).trim() : null,
  }
}

async function pushPending(icbs: Knex, s: IcbsSettingsRow) {
  const rows = (await db('payment_instructions as pi')
    .join('invoices as i', 'pi.invoice_id', 'i.id')
    .join('sellers as s', 'pi.seller_id', 's.id')
    .leftJoin('gold_purchase_agreements as a', 'i.agreement_id', 'a.id')
    .leftJoin('banks as bk', 'bk.name', 'pi.bank_name')
    .leftJoin('users as ou', 'pi.originating_user_id', 'ou.id')
    .leftJoin('users as vu', 'pi.verifying_user_id', 'vu.id')
    .where('pi.status', 'pending')
    .whereNull('pi.icbs_pushed_at')
    .orderBy('pi.created_at', 'asc')
    .limit(BATCH_SIZE)
    .select(
      'pi.id',
      'pi.amount_tzs',
      'pi.bank_name',
      'pi.branch_name',
      'pi.account_no',
      'pi.account_holder_name',
      'pi.icbs_push_attempts',
      'i.invoice_no',
      'i.invoice_type',
      'a.agreement_no',
      's.name as seller_name',
      's.tin_vrn_no as seller_tin',
      'bk.code as bank_code',
      'ou.email as originating_email',
      'vu.email as verifying_email',
    )) as PendingPushRow[]

  let pushed = 0
  let pushFailed = 0
  for (const r of rows) {
    try {
      const row = buildInterfaceRow(s, r)
      const existing = await icbs(ICBS_TABLE).where('AP_REFERENCE', row.AP_REFERENCE).first('AP_REFERENCE')
      if (!existing) await icbs(ICBS_TABLE).insert(row)
      await db('payment_instructions')
        .where({ id: r.id })
        .update({ icbs_pushed_at: new Date(), icbs_push_attempts: r.icbs_push_attempts + 1, icbs_last_error: null })
      pushed++
    } catch (err) {
      pushFailed++
      const message = err instanceof Error ? err.message : String(err)
      console.warn(`[icbs] push of ${r.invoice_no} failed: ${message}`)
      await db('payment_instructions')
        .where({ id: r.id })
        .update({ icbs_push_attempts: r.icbs_push_attempts + 1, icbs_last_error: message.slice(0, 500) })
    }
  }
  return { pushed, pushFailed }
}

// --- Feedback: iCBS -> DGPP -------------------------------------------------

interface AwaitingRow {
  id: string
  invoice_id: string
  seller_id: string
  amount_tzs: string
  status: string
  invoice_no: string
}

interface IcbsOutcomeRow {
  AP_REFERENCE: string
  TRANSACTION_STATUS: string | null
  PAYMENT_ID: number | null
  VALUE_DATE: string | null
  FEEDBACK_CODE: string | null
  FEEDBACK_DESC: string | null
}

async function readFeedback(icbs: Knex, s: IcbsSettingsRow) {
  const paid = statusList(s.paid_statuses)
  const failedStatuses = statusList(s.failed_statuses)
  if (paid.length === 0 && failedStatuses.length === 0) return { completed: 0, failed: 0 }

  const awaiting = (await db('payment_instructions as pi')
    .join('invoices as i', 'pi.invoice_id', 'i.id')
    .where('pi.status', 'pending')
    .whereNotNull('pi.icbs_pushed_at')
    .select('pi.id', 'pi.invoice_id', 'pi.seller_id', 'pi.amount_tzs', 'pi.status', 'i.invoice_no')) as AwaitingRow[]

  let completed = 0
  let failed = 0
  // Oracle caps an IN list at 1000 items.
  for (let i = 0; i < awaiting.length; i += 500) {
    const chunk = awaiting.slice(i, i + 500)
    const outcomes = (await icbs(ICBS_TABLE)
      .whereIn(
        'AP_REFERENCE',
        chunk.map((c) => c.invoice_no),
      )
      .select('AP_REFERENCE', 'TRANSACTION_STATUS', 'PAYMENT_ID', 'VALUE_DATE', 'FEEDBACK_CODE', 'FEEDBACK_DESC')) as IcbsOutcomeRow[]
    const byRef = new Map(outcomes.map((o) => [o.AP_REFERENCE, o]))

    for (const instr of chunk) {
      const o = byRef.get(instr.invoice_no)
      const st = (o?.TRANSACTION_STATUS ?? '').trim()
      if (!o || !st) continue
      const outcome = paid.includes(st) ? 'completed' : failedStatuses.includes(st) ? 'failed' : null
      if (!outcome) continue

      const notes = [o.FEEDBACK_CODE, o.FEEDBACK_DESC].filter(Boolean).join(' - ') || null
      try {
        await applyPaymentInstructionFeedback(instr, {
          status: outcome,
          reference: o.PAYMENT_ID != null ? String(o.PAYMENT_ID) : instr.invoice_no,
          paidDate: o.VALUE_DATE ?? today(),
          notes,
          source: 'iCBS',
        })
        if (outcome === 'completed') completed++
        else failed++
      } catch (err) {
        console.warn(`[icbs] applying feedback for ${instr.invoice_no} failed: ${err instanceof Error ? err.message : err}`)
      }
    }
  }
  return { completed, failed }
}

// --- Orchestration ----------------------------------------------------------

async function doSync(): Promise<IcbsSyncResult> {
  const result: IcbsSyncResult = {
    ranAt: new Date().toISOString(),
    pushed: 0,
    pushFailed: 0,
    completed: 0,
    failed: 0,
    skippedReason: null,
    error: null,
  }
  try {
    if (!icbsDb) {
      result.skippedReason = 'iCBS connection is not configured (ICBS_DB_* in .env)'
      return result
    }
    const s = await getIcbsSettings()
    if (!s.enabled) {
      result.skippedReason = 'iCBS integration is switched off in iCBS Setup'
      return result
    }
    const missing = missingIcbsSettings(s)
    if (missing.length) {
      result.skippedReason = `iCBS Setup is incomplete: ${missing.join(', ')}`
      return result
    }
    Object.assign(result, await pushPending(icbsDb, s))
    Object.assign(result, await readFeedback(icbsDb, s))
  } catch (err) {
    result.error = err instanceof Error ? err.message : String(err)
    console.warn(`[icbs] sync failed: ${result.error}`)
  }
  return result
}

/** Runs one push + feedback pass; concurrent callers share the in-flight run. */
export function runIcbsSync(): Promise<IcbsSyncResult> {
  if (!running) {
    running = doSync()
      .then((r) => {
        lastSync = r
        return r
      })
      .finally(() => {
        running = null
      })
  }
  return running
}

export async function testIcbsConnection(): Promise<{ ok: boolean; message: string }> {
  if (!icbsDb) return { ok: false, message: 'iCBS connection is not configured (ICBS_DB_* in .env)' }
  try {
    const rows = await icbsDb(ICBS_TABLE).count('* as c')
    return { ok: true, message: `Connected - ${ICBS_TABLE} has ${Number((rows[0] as { c: number }).c)} rows` }
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : String(err) }
  }
}

export function startIcbsWorker() {
  if (!icbsDb) {
    console.log('[icbs] ICBS_DB_* not set - iCBS payment interface disabled')
    return
  }
  console.log(`[icbs] payment interface sync every ${SYNC_INTERVAL_MS / 1000}s -> ${ICBS_TABLE}`)
  setTimeout(() => void runIcbsSync(), 5_000)
  setInterval(() => void runIcbsSync(), SYNC_INTERVAL_MS).unref()
}
