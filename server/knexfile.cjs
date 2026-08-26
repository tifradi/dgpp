// CommonJS on purpose: the knex CLI resolves this outside the app's ESM
// module graph. Runtime code uses src/lib/knex.ts instead - kept in sync
// manually since it's a handful of lines.
const config = {
  client: 'mysql2',
  connection: {
    host: process.env.DB_HOST ?? '127.0.0.1',
    port: Number(process.env.DB_PORT ?? 3306),
    user: process.env.DB_USER ?? 'root',
    password: process.env.DB_PASSWORD ?? '',
    database: process.env.DB_NAME ?? 'dgpp',
    dateStrings: ['DATE'],
  },
  migrations: {
    directory: './migrations',
  },
  seeds: {
    directory: './seeds',
  },
}

module.exports = config
