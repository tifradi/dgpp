/**
 * Market Registrar staff work at one specific mineral market - mirrors the
 * refinery_id scoping added for Refinery Receiving/Results staff.
 *
 * @param { import("knex").Knex } knex
 */
exports.up = async function up(knex) {
  await knex.schema.alterTable('users', (table) => {
    table
      .string('mineral_market_id', 36)
      .references('id')
      .inTable('mineral_markets')
      .onDelete('SET NULL')
  })
}

/**
 * @param { import("knex").Knex } knex
 */
exports.down = async function down(knex) {
  await knex.schema.alterTable('users', (table) => {
    table.dropColumn('mineral_market_id')
  })
}
