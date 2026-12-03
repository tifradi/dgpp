import Knex from 'knex'

// Kept in sync with knexfile.cjs by hand - that file is CJS for the knex
// CLI, this one is the TS instance the running app imports. (The pool /
// resilience settings below are runtime-only; the CLI doesn't need them.)
//
// DB_CLIENT selects the driver per deployment (mysql2 for most clients,
// oracledb for the ones running on Oracle). Connection shape differs
// between the two - Oracle addresses a database via connectString rather
// than a database name - so it's branched below instead of forced into
// one flat shape.
export const dbClient = process.env.DB_CLIENT ?? 'mysql2'
export const isOracle = dbClient === 'oracledb'

export function envInt(name: string, fallback: number): number {
  const n = Number(process.env[name])
  return Number.isFinite(n) && n >= 0 ? n : fallback
}

// --- Resilience tuning (all overridable from .env) ---------------------
// Close pooled connections idle longer than this, so we drop them before a
// firewall / DB idle-session limit silently kills them under us.
const POOL_IDLE_MS = envInt('DB_POOL_IDLE_MS', 60_000)
// Ping a pooled connection before handing it out if it has sat idle this
// long (SQLAlchemy's pool_pre_ping, but skipped for recently-used ones so
// busy periods don't pay a round-trip per query).
const PING_AFTER_IDLE_MS = envInt('DB_PING_AFTER_IDLE_MS', 30_000)
const PING_TIMEOUT_MS = envInt('DB_PING_TIMEOUT_MS', 5_000)
// Upper bound on any single round-trip to Oracle, so a half-dead network
// path fails the request instead of hanging it forever. 0 disables.
const CALL_TIMEOUT_MS = envInt('DB_CALL_TIMEOUT_MS', 120_000)
// TCP keepalive probe interval (minutes) sent by the Oracle driver - keeps
// idle sessions alive through firewalls and detects dead peers.
const EXPIRE_TIME_MIN = envInt('DB_EXPIRE_TIME_MIN', 2)

// Thin-mode node-oracledb reports a lost connection with NJS-5xx codes,
// which knex's own isConnectionError() list (thick-mode DPI-*/ORA-* only)
// doesn't recognise - so without this knex would keep returning dead
// connections to the pool.
const CONNECTION_LOST_CODES = [
  'NJS-003', // invalid or closed connection
  'NJS-500', // connection to the Oracle Database was broken
  'NJS-501', // connection is not open / was closed
  'NJS-503', // connection could not be established
  'NJS-510', // connect timed out
  'NJS-521', // connection closed by the server
  'DPI-1010',
  'DPI-1080',
  'ORA-03113',
  'ORA-03114',
  'ORA-03135',
  'ORA-00028',
  'ORA-02396', // exceeded maximum idle time
  'ORA-12170', // TNS connect timeout
  'ORA-12537', // TNS connection closed
  'ORA-12541', // no listener
  'ORA-12547', // TNS lost contact
]

export function isConnectionLostError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '')
  return CONNECTION_LOST_CODES.some((code) => msg.includes(code))
}

// Adds the expire_time keepalive to a connect string: as an EZConnect Plus
// parameter for host:port/service, or as (EXPIRE_TIME=n) for a full
// "(DESCRIPTION=..." descriptor (needed for SID-based databases like
// iCBS). Bare TNS aliases are left untouched - set EXPIRE_TIME in
// tnsnames.ora for those.
export function withEzConnectParams(connectString: string): string {
  if (EXPIRE_TIME_MIN === 0 || /expire_time/i.test(connectString)) return connectString
  const trimmed = connectString.trim()
  if (/^\(\s*DESCRIPTION\s*=/i.test(trimmed)) {
    return trimmed.replace(/^\(\s*DESCRIPTION\s*=/i, `(DESCRIPTION=(EXPIRE_TIME=${EXPIRE_TIME_MIN})`)
  }
  if (!trimmed.includes('/')) return connectString
  return `${trimmed}${trimmed.includes('?') ? '&' : '?'}expire_time=${EXPIRE_TIME_MIN}`
}

const connection = isOracle
  ? {
      user: process.env.DB_USER ?? 'system',
      password: process.env.DB_PASSWORD ?? '',
      connectString: withEzConnectParams(
        process.env.DB_CONNECT_STRING ??
          `${process.env.DB_HOST ?? '127.0.0.1'}:${process.env.DB_PORT ?? 1521}/${process.env.DB_NAME ?? 'dgpp'}`,
      ),
    }
  : {
      host: process.env.DB_HOST ?? '127.0.0.1',
      port: Number(process.env.DB_PORT ?? 3306),
      user: process.env.DB_USER ?? 'root',
      password: process.env.DB_PASSWORD ?? '',
      database: process.env.DB_NAME ?? 'dgpp',
      // DATE columns (e.g. gold_holdings.recorded_at) as plain 'YYYY-MM-DD'
      // strings, not JS Date objects - otherwise they get constructed at
      // local midnight and can shift a day when serialized to JSON/UTC.
      // mysql2 accepts string[] here at runtime; knex's connection type is
      // just stricter (boolean-only), hence the cast.
      dateStrings: ['DATE'] as unknown as boolean,
    }

// Minimal shape of the node-oracledb Connection bits used here - the
// driver is only loaded when DB_CLIENT=oracledb, so no static type import.
interface OracleConn {
  isHealthy(): boolean
  ping(): Promise<void>
  execute(sql: string): Promise<unknown>
  callTimeout: number
  // Stamped by us on release; used to decide whether a pre-ping is needed.
  __lastReleasedAt?: number
}

// Oracle has no date-only type: knex's table.date() creates DATE, which
// carries a time and would come back as a JS Date at local midnight - the
// same day-shift-on-JSON problem dateStrings solves for MySQL above. So, to
// match MySQL's behaviour both ways:
//  - every session uses 'YYYY-MM-DD' as its date format, so 'YYYY-MM-DD'
//    strings bound into DATE columns parse (the default DD-MON-RR would
//    reject them with ORA-01861), and
//  - DATE columns are fetched as strings in that format (fetchTypeHandler
//    below). TIMESTAMP columns (created_at etc.) still return Date objects,
//    as they do on MySQL.
// Kept in sync with knexfile.cjs, which applies the same for the CLI.
const ORACLE_DATE_SESSION_SQL = "ALTER SESSION SET NLS_DATE_FORMAT = 'YYYY-MM-DD'"

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`ping timed out after ${ms}ms`)), ms)
    p.then(
      (v) => {
        clearTimeout(t)
        resolve(v)
      },
      (e) => {
        clearTimeout(t)
        reject(e)
      },
    )
  })
}

const oraclePoolHooks = {
  afterCreate(conn: OracleConn, done: (err: Error | null, conn: OracleConn) => void) {
    if (CALL_TIMEOUT_MS > 0) conn.callTimeout = CALL_TIMEOUT_MS
    // See ORACLE_DATE_SESSION_SQL / fetchTypeHandler below.
    conn.execute(ORACLE_DATE_SESSION_SQL).then(
      () => done(null, conn),
      (err: Error) => done(err, conn),
    )
  },
  // Runs every time the pool is about to hand out a connection. Returning
  // false makes knex/tarn destroy it and transparently try another (or open
  // a fresh one) - so a dead connection never reaches a route handler.
  async validate(conn: OracleConn): Promise<boolean> {
    if (!conn.isHealthy()) return false
    const idleFor = Date.now() - (conn.__lastReleasedAt ?? 0)
    if (idleFor < PING_AFTER_IDLE_MS) return true
    try {
      await withTimeout(conn.ping(), PING_TIMEOUT_MS)
      return true
    } catch (err) {
      console.warn(`[db] dropping stale Oracle connection: ${err instanceof Error ? err.message : err}`)
      return false
    }
  },
}

export interface KnexOptions {
  client: string
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  connection: any
  poolMax: number
  // Prefix for log lines, e.g. "db" / "icbs".
  label: string
}

/**
 * Builds a knex instance with this app's pool settings. For Oracle it adds
 * the pre-ping validate hook, call timeout, YYYY-MM-DD dates and dead-
 * connection eviction described above - shared by the main DB (`db`) and
 * the iCBS interface DB (src/lib/icbs.ts).
 */
export function createKnex(opts: KnexOptions): Knex.Knex {
  const oracle = opts.client === 'oracledb'
  const instance = Knex({
    client: opts.client,
    connection: opts.connection,
    pool: {
      min: 0,
      max: opts.poolMax,
      idleTimeoutMillis: POOL_IDLE_MS,
      reapIntervalMillis: 10_000,
      acquireTimeoutMillis: envInt('DB_ACQUIRE_TIMEOUT_MS', 30_000),
      createTimeoutMillis: envInt('DB_CONNECT_TIMEOUT_MS', 15_000),
      // Back off briefly between failed connection attempts (e.g. DB restart).
      createRetryIntervalMillis: 500,
      ...(oracle ? oraclePoolHooks : {}),
    },
  })

  if (oracle) {
    // Record when each connection went back to the pool (feeds validate()'s
    // idle check), and flag ones that died mid-query so they're dropped
    // rather than reused. Transactions use their own release no-op, so this
    // only fires when a connection genuinely returns to the pool.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const client = instance.client as any
    installOracleDateHandler(client.driver)

    const release = client.releaseConnection.bind(client)
    client.releaseConnection = (conn: OracleConn & { __knex__disposed?: unknown }) => {
      conn.__lastReleasedAt = Date.now()
      if (!conn.__knex__disposed && !conn.isHealthy()) conn.__knex__disposed = 'connection unhealthy'
      return release(conn)
    }
    instance.on('query-error', (err: unknown) => {
      if (isConnectionLostError(err)) console.warn(`[${opts.label}] Oracle connection lost: ${(err as Error).message}`)
    })
  }
  return instance
}

// The driver's fetchTypeHandler is process-global, so this applies to every
// Oracle connection (main DB and iCBS alike) - which is what we want.
// Thin mode ignores NLS_DATE_FORMAT when fetching as STRING (it uses
// Date#toString), so format here instead. The driver builds DATE values in
// the process's local time zone, so local getters give back exactly the
// calendar date stored, whatever TZ the server runs in.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function installOracleDateHandler(oracledb: any) {
  const pad = (n: number) => String(n).padStart(2, '0')
  const toYmd = (d: Date | null) =>
    d === null ? null : `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
  oracledb.fetchTypeHandler = (meta: { dbType: unknown }) =>
    meta.dbType === oracledb.DB_TYPE_DATE ? { converter: toYmd } : undefined
}

export const db = createKnex({
  client: dbClient,
  connection,
  poolMax: envInt('DB_POOL_MAX', 10),
  label: 'db',
})
