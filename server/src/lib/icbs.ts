import type { Knex } from 'knex'
import { createKnex, db, envInt, withEzConnectParams } from './knex.js'
import { applyPaymentInstructionFeedback } from '../routes/paymentInstructions.js'

/**
 * Second database: iCBS (Oracle, SYM50 schema). Payment instructions raised
 * in DGPP are copied into iCBS's ICBS_PAYMENT_INTERFACE table; iCBS loads
 * and pays them and writes the outcome back into the same rows, which the
 * sync below reads back.
 *
 * Table layout (one-to-many): each sync run sends ONE BATCH -
 *   - one DR line from the funding account for the batch total, and
 *   - one CR line per payment (via the fixed clearing account), carrying
 *     the seller's bank account in SUPPLIER_BANK_ACCT_NO/_DESC/_BIC_CODE.
 * Every line shares the batch's BATCH_NO and has its own unique
 * PAYMENT_ID, both generated here. Lines go in as STATUS 'NEW'; iCBS sets
 * STATUS 'OLD' once loaded, and STATUS_DESCRIPTION (PAID, REJECTED, ...)
 * and REFERENCE1 (payment reference) with the outcome.
 *
 * Outbox pattern: the local payment_instructions row is created inside the
 * business transaction as before; this worker copies it to iCBS afterwards
 * (a cross-database insert can't share that transaction). Batch and
 * payment numbers are assigned and saved in DGPP *before* sending, the
 * whole batch is inserted in one iCBS transaction, and a retry first
 * checks whether that batch already landed - so a failed or interrupted
 * push is retried with the same numbers and never duplicated.
 */

const ICBS_TABLE = (process.env.ICBS_INTERFACE_TABLE ?? 'ICBS_PAYMENT_INTERFACE').trim().toUpperCase()
const SYNC_INTERVAL_MS = envInt('ICBS_SYNC_INTERVAL_MS', 60_000)
const MAX_PAYMENTS_PER_BATCH = envInt('ICBS_MAX_PAYMENTS_PER_BATCH', 100)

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
  dr_client_no: string | null
  dr_account_no: string | null
  dr_account_type: string
  dr_bic_code: string | null
  cr_client_no: string | null
  cr_account_no: string | null
  cr_account_type: string
  cr_bic_code: string | null
  payment_source: string
  currency_code: string
  currency_conversion_type: string
  count_category: string
  direction_category: string
  initial_status: string
  paid_statuses: string
  failed_statuses: string
  next_batch_no: number | string | null
  next_payment_id: number | string | null
  updated_by_user_id: string | null
  updated_at: Date | null
}

/** Text setting fields and their iCBS column width. All are required. */
export const ICBS_SETTING_FIELDS = {
  dr_client_no: { max: 10 },
  dr_account_no: { max: 20 },
  dr_account_type: { max: 5 },
  dr_bic_code: { max: 20 },
  cr_client_no: { max: 10 },
  cr_account_no: { max: 20 },
  cr_account_type: { max: 5 },
  cr_bic_code: { max: 20 },
  payment_source: { max: 20 },
  currency_code: { max: 5 },
  currency_conversion_type: { max: 20 },
  count_category: { max: 30 },
  direction_category: { max: 30 },
  initial_status: { max: 10 },
  paid_statuses: { max: 100 },
  failed_statuses: { max: 100 },
} as const

export type IcbsSettingField = keyof typeof ICBS_SETTING_FIELDS

export async function getIcbsSettings(): Promise<IcbsSettingsRow> {
  const row = await db<IcbsSettingsRow>('icbs_settings').where({ id: 'default' }).first()
  if (!row) throw new Error('icbs_settings row missing - run the migrations')
  return row
}

export function missingIcbsSettings(s: IcbsSettingsRow): IcbsSettingField[] {
  return (Object.keys(ICBS_SETTING_FIELDS) as IcbsSettingField[]).filter((f) => !String(s[f] ?? '').trim())
}

function statusList(v: string | null): string[] {
  return (v ?? '')
    .split(',')
    .map((x) => x.trim().toUpperCase())
    .filter(Boolean)
}

// --- Sync state (shown on the setup page) ----------------------------------

export interface IcbsSyncResult {
  ranAt: string
  batchesSent: number
  paymentsSent: number
  batchesFailed: number
  paymentsHeld: number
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

// --- Building lines ---------------------------------------------------------

interface PaymentRow {
  id: string
  amount_tzs: string | number
  account_no: string
  account_holder_name: string
  icbs_payment_id: number | string | null
  icbs_push_attempts: number
  invoice_no: string
  invoice_type: 'prepayment' | 'standard'
  agreement_no: string | null
  seller_name: string
  bank_name: string
  bank_bic_code: string | null
  originating_email: string | null
}

interface BatchRow {
  batch_no: number | string
  dr_payment_id: number | string
  total_tzs: number | string
  line_count: number
  push_attempts: number
}

const pad2 = (n: number) => String(n).padStart(2, '0')
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']

function ymd(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}

/** iCBS CREATED_BY for a DGPP user: the login part of their email, upper-cased. */
function userCode(email: string | null): string {
  const local = (email ?? '').split('@')[0].trim().toUpperCase()
  return (local || 'DGPP').slice(0, 30)
}

function requireFit(label: string, value: string, max: number): string {
  if (value.length > max) throw new Error(`${label} "${value}" is longer than iCBS allows (${max} characters)`)
  return value
}

const batchRef = (batchNo: number) => `DGPP-BATCH-${batchNo}`

/** Throws (with a message shown on the Payment Instructions page) if a payment can't be sent as-is. */
function validatePayment(r: PaymentRow) {
  requireFit('Invoice number', r.invoice_no, 50)
  requireFit('Account number', r.account_no.trim(), 50)
  if (!r.bank_bic_code?.trim()) {
    throw new Error(`Bank "${r.bank_name}" has no BIC code - set it on the Banks page`)
  }
  requireFit('BIC code', r.bank_bic_code.trim(), 30)
  if (!(Number(r.amount_tzs) > 0)) throw new Error('Amount must be greater than zero')
}

export function buildBatchLines(s: IcbsSettingsRow, batch: BatchRow, payments: PaymentRow[], now = new Date()) {
  const date = ymd(now)
  const batchNo = Number(batch.batch_no)
  const common = {
    BATCH_NO: batchNo,
    STATUS: s.initial_status,
    EFFECTIVE_DATE: date,
    CCY: s.currency_code,
    DATE_CREATED: now,
    PAYMENT_SOURCE: s.payment_source,
    CURRENCY_CONVERSION_DATE: date,
    CURRENCY_CONVERSION_TYPE: s.currency_conversion_type,
    MID_RATE: 1,
    BASE_RATE: 1,
    BUY_RATE: 1,
    SELL_RATE: 1,
    COUNT_CATEGORY: s.count_category,
    DIRECTION_CATEGORY: s.direction_category,
    TRANSACTION_DATE: date,
    PERIOD_NAME: `${MONTHS[now.getMonth()]}-${now.getFullYear()}`,
    // Written by iCBS (payment reference) / left for iCBS's own use.
    REFERENCE1: null,
    STATUS_DESCRIPTION: null,
    LANDED_LEVEL: null,
    WF_TRANSFER_LINK_ID: null,
  }

  const total = Number(batch.total_tzs)
  const dr = {
    ...common,
    CREATED_BY: 'DGPP',
    CLIENT_NO: s.dr_client_no,
    ACCOUNT_NO: s.dr_account_no,
    ACCOUNT_TYPE: s.dr_account_type,
    BIC_CODE: s.dr_bic_code,
    TRAN_AMOUNT: total,
    DR_CR: 'DR',
    EQUIVALENT_AMT: total,
    RELATED_REF_NO: batchRef(batchNo),
    TRANSACTION_DESCRIPTION: `DGPP gold purchase payments - batch ${batchNo} (${payments.length} payment${payments.length === 1 ? '' : 's'})`,
    PAYMENT_ID: Number(batch.dr_payment_id),
    SUPPLIER_BANK_ACCT_NO: null,
    SUPPLIER_BANK_ACCT_DESC: null,
    SUPPLIER_BIC_CODE: null,
  }

  const crs = payments.map((r) => {
    const amount = Number(r.amount_tzs)
    const kind = r.invoice_type === 'prepayment' ? 'prepayment' : 'settlement'
    const description = `DGPP ${kind} ${r.invoice_no}${r.agreement_no ? ` / ${r.agreement_no}` : ''} - ${r.seller_name}`
    return {
      ...common,
      CREATED_BY: userCode(r.originating_email),
      CLIENT_NO: s.cr_client_no,
      ACCOUNT_NO: s.cr_account_no,
      ACCOUNT_TYPE: s.cr_account_type,
      BIC_CODE: s.cr_bic_code,
      TRAN_AMOUNT: amount,
      DR_CR: 'CR',
      EQUIVALENT_AMT: amount,
      // Our key back to the instruction - never truncated.
      RELATED_REF_NO: requireFit('Invoice number', r.invoice_no, 50),
      TRANSACTION_DESCRIPTION: description.slice(0, 200).trim(),
      PAYMENT_ID: Number(r.icbs_payment_id),
      SUPPLIER_BANK_ACCT_NO: requireFit('Account number', r.account_no.trim(), 50),
      SUPPLIER_BANK_ACCT_DESC: r.account_holder_name.slice(0, 250).trim(),
      SUPPLIER_BIC_CODE: (r.bank_bic_code ?? '').trim(),
    }
  })

  return [dr, ...crs]
}

// --- Push: DGPP -> iCBS -----------------------------------------------------

function paymentsQuery() {
  return db('payment_instructions as pi')
    .join('invoices as i', 'pi.invoice_id', 'i.id')
    .join('sellers as s', 'pi.seller_id', 's.id')
    .leftJoin('gold_purchase_agreements as a', 'i.agreement_id', 'a.id')
    .leftJoin('banks as bk', 'bk.name', 'pi.bank_name')
    .leftJoin('users as ou', 'pi.originating_user_id', 'ou.id')
    .select(
      'pi.id',
      'pi.amount_tzs',
      'pi.account_no',
      'pi.account_holder_name',
      'pi.bank_name',
      'pi.icbs_payment_id',
      'pi.icbs_push_attempts',
      'i.invoice_no',
      'i.invoice_type',
      'a.agreement_no',
      's.name as seller_name',
      'bk.bic_code as bank_bic_code',
      'ou.email as originating_email',
    )
}

/** Assigns BATCH_NO / PAYMENT_IDs and records the batch in DGPP, before anything is sent. */
async function allocateBatch(icbs: Knex, payments: PaymentRow[]): Promise<BatchRow> {
  return db.transaction(async (trx) => {
    const st = await trx<IcbsSettingsRow>('icbs_settings').where({ id: 'default' }).forUpdate().first()
    let nextBatch = st?.next_batch_no != null ? Number(st.next_batch_no) : null
    let nextPid = st?.next_payment_id != null ? Number(st.next_payment_id) : null
    if (nextBatch === null || nextPid === null) {
      // First use: start after whatever is already in the iCBS table.
      const m = (await icbs(ICBS_TABLE).max('BATCH_NO as b').max('PAYMENT_ID as p').first()) as {
        b: number | null
        p: number | null
      }
      nextBatch ??= Number(m?.b ?? 0) + 1
      nextPid ??= Number(m?.p ?? 0) + 1
    }

    const batchNo = nextBatch
    let pid = nextPid
    const drPaymentId = pid++
    let total = 0
    for (const p of payments) {
      const updated = await trx('payment_instructions')
        .where({ id: p.id })
        .whereNull('icbs_batch_no')
        .update({ icbs_batch_no: batchNo, icbs_payment_id: pid })
      if (updated !== 1) throw new Error(`Payment instruction ${p.invoice_no} was already batched`)
      p.icbs_payment_id = pid++
      total += Number(p.amount_tzs)
    }

    const batch: BatchRow = {
      batch_no: batchNo,
      dr_payment_id: drPaymentId,
      total_tzs: Math.round(total * 100) / 100,
      line_count: payments.length + 1,
      push_attempts: 0,
    }
    await trx('icbs_batches').insert({ ...batch, created_at: new Date() })
    await trx('icbs_settings').where({ id: 'default' }).update({ next_batch_no: batchNo + 1, next_payment_id: pid })
    return batch
  })
}

/** Inserts a batch's lines into iCBS in one transaction (idempotent), then marks it sent in DGPP. */
async function sendBatch(icbs: Knex, s: IcbsSettingsRow, batch: BatchRow): Promise<boolean> {
  const batchNo = Number(batch.batch_no)
  // Only still-pending payments: one closed meanwhile (e.g. marked paid by
  // staff before a retry) must not be sent, so the DR total is recomputed.
  const payments = (await paymentsQuery()
    .where('pi.icbs_batch_no', batchNo)
    .where('pi.status', 'pending')
    .orderBy('pi.icbs_payment_id', 'asc')) as PaymentRow[]

  if (payments.length === 0) {
    await db('icbs_batches')
      .where({ batch_no: batchNo })
      .update({ pushed_at: new Date(), last_error: 'No pending payments left in this batch - nothing sent' })
    return true
  }
  if (payments.length !== batch.line_count - 1) {
    const total = Math.round(payments.reduce((sum, p) => sum + Number(p.amount_tzs), 0) * 100) / 100
    batch = { ...batch, total_tzs: total, line_count: payments.length + 1 }
    await db('icbs_batches').where({ batch_no: batchNo }).update({ total_tzs: total, line_count: batch.line_count })
  }

  try {
    const lines = buildBatchLines(s, batch, payments)
    await icbs.transaction(async (t) => {
      const already = await t(ICBS_TABLE)
        .where({ PAYMENT_SOURCE: s.payment_source, BATCH_NO: batchNo, RELATED_REF_NO: batchRef(batchNo) })
        .first('BATCH_NO')
      if (!already) await t(ICBS_TABLE).insert(lines)
    })
    const now = new Date()
    await db.transaction(async (trx) => {
      await trx('icbs_batches')
        .where({ batch_no: batchNo })
        .update({ pushed_at: now, push_attempts: batch.push_attempts + 1, last_error: null })
      await trx('payment_instructions')
        .where({ icbs_batch_no: batchNo })
        .update({ icbs_pushed_at: now, icbs_last_error: null, icbs_push_attempts: trx.raw('?? + 1', ['icbs_push_attempts']) })
    })
    return true
  } catch (err) {
    const message = (err instanceof Error ? err.message : String(err)).slice(0, 500)
    console.warn(`[icbs] batch ${batchNo} failed: ${message}`)
    await db('icbs_batches').where({ batch_no: batchNo }).update({ push_attempts: batch.push_attempts + 1, last_error: message })
    await db('payment_instructions')
      .where({ icbs_batch_no: batchNo })
      .update({
        icbs_last_error: `Batch ${batchNo}: ${message}`.slice(0, 500),
        icbs_push_attempts: db.raw('?? + 1', ['icbs_push_attempts']),
      })
    return false
  }
}

async function pushPending(icbs: Knex, s: IcbsSettingsRow) {
  const result = { batchesSent: 0, paymentsSent: 0, batchesFailed: 0, paymentsHeld: 0 }

  const send = async (b: BatchRow) => {
    if (await sendBatch(icbs, s, b)) {
      result.batchesSent++
      result.paymentsSent += b.line_count - 1
    } else {
      result.batchesFailed++
    }
  }

  // 1. Retry batches allocated earlier but not yet in iCBS (same numbers).
  const unsent = (await db('icbs_batches').whereNull('pushed_at').orderBy('batch_no', 'asc')) as BatchRow[]
  for (const b of unsent) await send(b)

  // 2. Batch up payments not yet in any batch. A payment with bad data is
  //    held back (error shown on it) rather than blocking the whole batch.
  const candidates = (await paymentsQuery()
    .where('pi.status', 'pending')
    .whereNull('pi.icbs_batch_no')
    .orderBy('pi.created_at', 'asc')
    .limit(MAX_PAYMENTS_PER_BATCH)) as PaymentRow[]

  const ready: PaymentRow[] = []
  for (const r of candidates) {
    try {
      validatePayment(r)
      ready.push(r)
    } catch (err) {
      result.paymentsHeld++
      const message = (err instanceof Error ? err.message : String(err)).slice(0, 500)
      await db('payment_instructions').where({ id: r.id }).update({ icbs_last_error: message })
    }
  }
  if (ready.length) await send(await allocateBatch(icbs, ready))

  return result
}

// --- Feedback: iCBS -> DGPP -------------------------------------------------

interface AwaitingRow {
  id: string
  invoice_id: string
  seller_id: string
  amount_tzs: string
  status: string
  invoice_no: string
  icbs_payment_id: number | string
  icbs_status: string | null
  icbs_status_description: string | null
}

interface IcbsOutcomeRow {
  PAYMENT_ID: number
  STATUS: string | null
  STATUS_DESCRIPTION: string | null
  REFERENCE1: string | null
}

async function readFeedback(icbs: Knex, s: IcbsSettingsRow) {
  const paid = statusList(s.paid_statuses)
  const rejected = statusList(s.failed_statuses)

  const awaiting = (await db('payment_instructions as pi')
    .join('invoices as i', 'pi.invoice_id', 'i.id')
    .where('pi.status', 'pending')
    .whereNotNull('pi.icbs_pushed_at')
    .whereNotNull('pi.icbs_payment_id')
    .select(
      'pi.id',
      'pi.invoice_id',
      'pi.seller_id',
      'pi.amount_tzs',
      'pi.status',
      'pi.icbs_payment_id',
      'pi.icbs_status',
      'pi.icbs_status_description',
      'i.invoice_no',
    )) as AwaitingRow[]

  let completed = 0
  let failed = 0
  // Oracle caps an IN list at 1000 items.
  for (let i = 0; i < awaiting.length; i += 500) {
    const chunk = awaiting.slice(i, i + 500)
    const outcomes = (await icbs(ICBS_TABLE)
      .where({ PAYMENT_SOURCE: s.payment_source, DR_CR: 'CR' })
      .whereIn(
        'PAYMENT_ID',
        chunk.map((c) => Number(c.icbs_payment_id)),
      )
      .select('PAYMENT_ID', 'STATUS', 'STATUS_DESCRIPTION', 'REFERENCE1')) as IcbsOutcomeRow[]
    const byPaymentId = new Map(outcomes.map((o) => [Number(o.PAYMENT_ID), o]))

    for (const instr of chunk) {
      const o = byPaymentId.get(Number(instr.icbs_payment_id))
      if (!o) continue
      const status = o.STATUS?.trim() || null
      const description = o.STATUS_DESCRIPTION?.trim() || null

      // Mirror iCBS's progress (NEW -> OLD, description) for staff to see.
      if (status !== instr.icbs_status || description !== instr.icbs_status_description) {
        await db('payment_instructions')
          .where({ id: instr.id })
          .update({ icbs_status: status, icbs_status_description: description })
      }

      const key = (description ?? '').toUpperCase()
      const outcome = paid.includes(key) ? 'completed' : rejected.includes(key) ? 'failed' : null
      if (!outcome) continue

      try {
        await applyPaymentInstructionFeedback(instr, {
          status: outcome,
          reference: o.REFERENCE1?.trim() || instr.invoice_no,
          paidDate: ymd(new Date()),
          notes: description,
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
    batchesSent: 0,
    paymentsSent: 0,
    batchesFailed: 0,
    paymentsHeld: 0,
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
    if (!Number(s.enabled)) {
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
