import Knex from 'knex'

// Kept in sync with knexfile.cjs by hand - that file is CJS for the knex
// CLI, this one is the TS instance the running app imports.
export const db = Knex({
  client: 'mysql2',
  connection: {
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
  },
  pool: { min: 0, max: 10 },
})
