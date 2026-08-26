const crypto = require('node:crypto')

/**
 * "Produced at (license code)" - the Primary Mining License (PML) or
 * production site the gold came from, per the Minerals Transportation
 * Permit. Was free text; becomes a registry like mineral types/markets.
 *
 * @param { import("knex").Knex } knex
 */
exports.up = async function up(knex) {
  await knex.schema.createTable('mining_licenses', (table) => {
    table.string('id', 36).primary()
    table.string('code', 100).notNullable().unique()
    table.string('status', 20).notNullable().defaultTo('active')
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now())
  })

  // Preserve any free-text produced_at already on file.
  const existingPermits = await knex('transportation_permits').select('id', 'produced_at')
  const licenseIdByCode = new Map()

  for (const permit of existingPermits) {
    const code = (permit.produced_at ?? '').trim()
    if (code && !licenseIdByCode.has(code.toLowerCase())) {
      const id = crypto.randomUUID()
      await knex('mining_licenses').insert({ id, code })
      licenseIdByCode.set(code.toLowerCase(), id)
    }
  }

  await knex.schema.alterTable('transportation_permits', (table) => {
    table.string('produced_at_id', 36)
  })

  for (const permit of existingPermits) {
    const code = (permit.produced_at ?? '').trim()
    if (!code) continue
    await knex('transportation_permits')
      .where({ id: permit.id })
      .update({ produced_at_id: licenseIdByCode.get(code.toLowerCase()) })
  }

  await knex.schema.alterTable('transportation_permits', (table) => {
    table.foreign('produced_at_id').references('id').inTable('mining_licenses').onDelete('SET NULL')
    table.dropColumn('produced_at')
  })
}

/**
 * @param { import("knex").Knex } knex
 */
exports.down = async function down(knex) {
  await knex.schema.alterTable('transportation_permits', (table) => {
    table.string('produced_at', 100)
  })

  const rows = await knex('transportation_permits as p')
    .leftJoin('mining_licenses as ml', 'p.produced_at_id', 'ml.id')
    .select('p.id', 'ml.code')
  for (const row of rows) {
    if (row.code) {
      await knex('transportation_permits').where({ id: row.id }).update({ produced_at: row.code })
    }
  }

  await knex.schema.alterTable('transportation_permits', (table) => {
    table.dropForeign('produced_at_id')
  })
  await knex.schema.alterTable('transportation_permits', (table) => {
    table.dropColumn('produced_at_id')
  })

  await knex.schema.dropTableIfExists('mining_licenses')
}
