const crypto = require('node:crypto')

/**
 * @param { import("knex").Knex } knex
 */
exports.up = async function up(knex) {
  await knex.schema.createTable('mineral_types', (table) => {
    table.string('id', 36).primary()
    table.string('name', 100).notNullable().unique()
    table.string('status', 20).notNullable().defaultTo('active')
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now())
  })

  await knex.schema.createTable('mineral_markets', (table) => {
    table.string('id', 36).primary()
    table.string('name', 255).notNullable().unique()
    table.string('status', 20).notNullable().defaultTo('active')
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now())
  })

  // Preserve any free-text mineral_type/mineral_market already on file by
  // registering those exact values first, so nothing typed before this
  // migration becomes orphaned once the columns below switch to FKs.
  const existingPermits = await knex('transportation_permits').select('id', 'mineral_type', 'mineral_market')
  const typeIdByName = new Map()
  const marketIdByName = new Map()

  for (const permit of existingPermits) {
    const typeName = (permit.mineral_type ?? '').trim()
    if (typeName && !typeIdByName.has(typeName.toLowerCase())) {
      const id = crypto.randomUUID()
      await knex('mineral_types').insert({ id, name: typeName })
      typeIdByName.set(typeName.toLowerCase(), id)
    }
    const marketName = (permit.mineral_market ?? '').trim()
    if (marketName && !marketIdByName.has(marketName.toLowerCase())) {
      const id = crypto.randomUUID()
      await knex('mineral_markets').insert({ id, name: marketName })
      marketIdByName.set(marketName.toLowerCase(), id)
    }
  }

  await knex.schema.alterTable('transportation_permits', (table) => {
    table.string('mineral_type_id', 36)
    table.string('mineral_market_id', 36)
  })

  for (const permit of existingPermits) {
    const typeId = typeIdByName.get((permit.mineral_type ?? '').trim().toLowerCase())
    const marketId = marketIdByName.get((permit.mineral_market ?? '').trim().toLowerCase())
    await knex('transportation_permits')
      .where({ id: permit.id })
      .update({ mineral_type_id: typeId ?? null, mineral_market_id: marketId ?? null })
  }

  await knex.schema.alterTable('transportation_permits', (table) => {
    table.foreign('mineral_type_id').references('id').inTable('mineral_types').onDelete('RESTRICT')
    table.foreign('mineral_market_id').references('id').inTable('mineral_markets').onDelete('SET NULL')
    table.dropColumn('mineral_type')
    table.dropColumn('mineral_market')
  })

  await knex.schema.alterTable('transportation_permits', (table) => {
    table.string('mineral_type_id', 36).notNullable().alter()
  })
}

/**
 * @param { import("knex").Knex } knex
 */
exports.down = async function down(knex) {
  await knex.schema.alterTable('transportation_permits', (table) => {
    table.string('mineral_type', 50)
    table.string('mineral_market', 255)
  })

  const rows = await knex('transportation_permits as p')
    .leftJoin('mineral_types as mt', 'p.mineral_type_id', 'mt.id')
    .leftJoin('mineral_markets as mm', 'p.mineral_market_id', 'mm.id')
    .select('p.id', 'mt.name as type_name', 'mm.name as market_name')
  for (const row of rows) {
    await knex('transportation_permits')
      .where({ id: row.id })
      .update({ mineral_type: row.type_name ?? 'Gold', mineral_market: row.market_name ?? null })
  }

  await knex.schema.alterTable('transportation_permits', (table) => {
    table.dropForeign('mineral_type_id')
    table.dropForeign('mineral_market_id')
  })
  await knex.schema.alterTable('transportation_permits', (table) => {
    table.dropColumn('mineral_type_id')
    table.dropColumn('mineral_market_id')
  })

  await knex.schema.dropTableIfExists('mineral_markets')
  await knex.schema.dropTableIfExists('mineral_types')
}
