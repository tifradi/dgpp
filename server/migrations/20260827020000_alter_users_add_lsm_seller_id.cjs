/**
 * LSM Officer accounts are scoped to one specific LSM seller, the same way
 * Market Registrar is scoped to one mineral_market_id.
 *
 * @param { import("knex").Knex } knex
 */
exports.up = async function up(knex) {
  await knex.schema.alterTable('users', (table) => {
    table
      .string('lsm_seller_id', 36)
      .references('id')
      .inTable('sellers')
      .onDelete('SET NULL')
  })
}

/**
 * @param { import("knex").Knex } knex
 */
exports.down = async function down(knex) {
  await knex.schema.alterTable('users', (table) => {
    table.dropColumn('lsm_seller_id')
  })
}
