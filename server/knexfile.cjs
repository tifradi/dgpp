// CommonJS on purpose: the knex CLI resolves this outside the app's ESM
// module graph. Runtime code uses src/lib/knex.ts instead - kept in sync
// manually since it's a handful of lines.
//
// Loaded standalone by the knex CLI (db:migrate/db:seed), so .env isn't
// picked up via index.ts's import - load it here too.
require('dotenv').config()

// DB_CLIENT selects the driver per deployment (mysql2 for most clients,
// oracledb for the ones running on Oracle). Connection shape differs
// between the two - Oracle addresses a database via connectString rather
// than a database name - so it's branched below instead of forced into
// one flat shape.
const client = process.env.DB_CLIENT ?? 'mysql2'

const connection =
  client === 'oracledb'
    ? {
        user: process.env.DB_USER ?? 'system',
        password: process.env.DB_PASSWORD ?? '',
        connectString:
          process.env.DB_CONNECT_STRING ??
          `${process.env.DB_HOST ?? '127.0.0.1'}:${process.env.DB_PORT ?? 1521}/${process.env.DB_NAME ?? 'dgpp'}`,
      }
    : {
        host: process.env.DB_HOST ?? '127.0.0.1',
        port: Number(process.env.DB_PORT ?? 3306),
        user: process.env.DB_USER ?? 'root',
        password: process.env.DB_PASSWORD ?? '',
        database: process.env.DB_NAME ?? 'dgpp',
        dateStrings: ['DATE'],
      }

// Oracle: 'YYYY-MM-DD' session date format so seeds/migrations can bind
// date strings into DATE columns (same as src/lib/knex.ts - see there).
const oraclePool = {
  afterCreate(conn, done) {
    conn.execute("ALTER SESSION SET NLS_DATE_FORMAT = 'YYYY-MM-DD'").then(
      () => done(null, conn),
      (err) => done(err, conn),
    )
  },
}

const config = {
  client,
  connection,
  ...(client === 'oracledb' ? { pool: oraclePool } : {}),
  migrations: {
    directory: './migrations',
  },
  seeds: {
    directory: './seeds',
  },
}

module.exports = config
