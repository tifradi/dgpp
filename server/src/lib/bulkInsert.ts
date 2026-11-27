import type { Knex } from 'knex'
import { isConnectionLostError, isOracle } from './knex.js'

type Row = Record<string, unknown>

// Multi-row INSERT that uses node-oracledb's executeMany() (array binding:
// one statement, one round-trip, the whole batch bound at once) when
// running on Oracle. knex's own multi-row insert on Oracle compiles to an
// `INSERT ALL ... SELECT FROM DUAL` whose SQL text and bind list grow with
// every row, which gets slow and can't reuse a cached statement.
//
// On MySQL - or whenever the rows aren't uniform enough to bind as one
// array - it falls back to the normal knex insert, so callers can use it
// unconditionally. Works with either `db` or a transaction `trx`; inside a
// transaction it runs on the transaction's connection and doesn't commit.
export async function bulkInsert(conn: Knex | Knex.Transaction, table: string, rows: Row[]): Promise<void> {
  if (rows.length === 0) return
  if (!isOracle || rows.length < 2) {
    await conn(table).insert(rows)
    return
  }

  const columns = Object.keys(rows[0])
  // knex fills a key missing from some rows with DEFAULT; executeMany would
  // bind NULL instead - so only take the fast path when every row has the
  // same keys.
  const sameShape = rows.every((r) => {
    const keys = Object.keys(r)
    return keys.length === columns.length && columns.every((c) => c in r)
  })
  const binds = rows.map((r) => columns.map((c) => normalise(r[c])))
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const client = conn.client as any
  const bindDefs = sameShape ? inferBindDefs(binds, columns.length, client.driver) : null
  if (!bindDefs) {
    await conn(table).insert(rows)
    return
  }

  // Identifiers quoted exactly as knex's Oracle dialect does, so the
  // lowercase table/column names created by the migrations match.
  const quote = (id: string) => `"${id.replace(/"/g, '""')}"`
  const sql =
    `insert into ${quote(table)} (${columns.map(quote).join(', ')}) ` +
    `values (${columns.map((_, i) => `:${i + 1}`).join(', ')})`

  // For a transaction, knex's trx client hands back the transaction's own
  // connection and its release is a no-op; for `db` it's a pooled one.
  const raw = await client.acquireConnection()
  try {
    await raw.executeMany(sql, binds, { bindDefs, autoCommit: !(conn as { isTransaction?: boolean }).isTransaction })
  } catch (err) {
    if (isConnectionLostError(err)) raw.__knex__disposed = err
    throw err
  } finally {
    await client.releaseConnection(raw)
  }
}

// Match knex's Oracle binding: booleans go in as 1/0.
function normalise(v: unknown): unknown {
  if (v === undefined) return null
  if (typeof v === 'boolean') return v ? 1 : 0
  return v
}

type Kind = 'string' | 'number' | 'date' | 'buffer'

function kindOf(v: unknown): Kind | 'unsupported' {
  if (typeof v === 'string') return 'string'
  if (typeof v === 'number') return 'number'
  if (v instanceof Date) return 'date'
  if (Buffer.isBuffer(v)) return 'buffer'
  return 'unsupported'
}

// executeMany needs one fixed type (and max size) per column. Returns null
// if a column mixes types or holds something we don't map, so the caller
// falls back to knex rather than guessing.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function inferBindDefs(binds: unknown[][], width: number, driver: any): object[] | null {
  const defs: object[] = []
  for (let col = 0; col < width; col++) {
    let kind: Kind | null = null
    let maxSize = 1
    for (const row of binds) {
      const v = row[col]
      if (v === null) continue
      const k = kindOf(v)
      if (k === 'unsupported' || (kind && kind !== k)) return null
      kind = k
      if (k === 'string') maxSize = Math.max(maxSize, Buffer.byteLength(v as string, 'utf8'))
      if (k === 'buffer') maxSize = Math.max(maxSize, (v as Buffer).length)
    }
    switch (kind) {
      case 'number':
        defs.push({ type: driver.NUMBER })
        break
      case 'date':
        defs.push({ type: driver.DATE })
        break
      case 'buffer':
        defs.push({ type: driver.BUFFER, maxSize })
        break
      default: // string, or a column that's NULL in every row
        defs.push({ type: driver.STRING, maxSize })
    }
  }
  return defs
}
