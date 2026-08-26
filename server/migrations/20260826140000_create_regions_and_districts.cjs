/**
 * @param { import("knex").Knex } knex
 */
exports.up = async function up(knex) {
  await knex.schema.createTable('regions', (table) => {
    table.string('id', 36).primary()
    table.string('name', 255).notNullable().unique()
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now())
  })

  await knex.schema.createTable('districts', (table) => {
    table.string('id', 36).primary()
    table
      .string('region_id', 36)
      .notNullable()
      .references('id')
      .inTable('regions')
      .onDelete('CASCADE')
    table.string('name', 255).notNullable()
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now())
    table.unique(['region_id', 'name'])
  })

  // Preserve any seller that already has a free-text region (e.g. Kilosa
  // Kwetu Trading Ltd's "Ruvuma"): turn each distinct value into a region
  // row before dropping the text column. district_id is left null - we
  // never had that information, so there's nothing to lose there.
  const crypto = require('node:crypto')
  const existingSellers = await knex('sellers').select('id', 'region').whereNotNull('region')
  const regionIdByName = new Map()

  for (const seller of existingSellers) {
    const trimmed = seller.region.trim()
    if (!trimmed) continue
    const key = trimmed.toLowerCase()
    if (!regionIdByName.has(key)) {
      const regionId = crypto.randomUUID()
      await knex('regions').insert({ id: regionId, name: trimmed })
      regionIdByName.set(key, regionId)
    }
  }

  await knex.schema.alterTable('sellers', (table) => {
    table.string('region_id', 36)
    table.string('district_id', 36)
  })

  for (const seller of existingSellers) {
    const trimmed = seller.region.trim()
    if (!trimmed) continue
    await knex('sellers')
      .where({ id: seller.id })
      .update({ region_id: regionIdByName.get(trimmed.toLowerCase()) })
  }

  await knex.schema.alterTable('sellers', (table) => {
    table.foreign('region_id').references('id').inTable('regions').onDelete('SET NULL')
    table.foreign('district_id').references('id').inTable('districts').onDelete('SET NULL')
    table.dropColumn('region')
  })
}

/**
 * @param { import("knex").Knex } knex
 */
exports.down = async function down(knex) {
  await knex.schema.alterTable('sellers', (table) => {
    table.string('region', 100)
  })

  const rows = await knex('sellers')
    .join('regions', 'sellers.region_id', 'regions.id')
    .select('sellers.id as seller_id', 'regions.name as region_name')
  for (const row of rows) {
    await knex('sellers').where({ id: row.seller_id }).update({ region: row.region_name })
  }

  await knex.schema.alterTable('sellers', (table) => {
    table.dropForeign('region_id')
    table.dropForeign('district_id')
  })
  await knex.schema.alterTable('sellers', (table) => {
    table.dropColumn('region_id')
    table.dropColumn('district_id')
  })

  await knex.schema.dropTableIfExists('districts')
  await knex.schema.dropTableIfExists('regions')
}
