/**
 * LSM (large-scale mining) sellers use the same registry as ASM sellers -
 * this flag just changes which pipeline (market registration vs. the
 * consignment/prepayment flow) applies to them. Existing sellers all
 * default to 'ASM'.
 *
 * @param { import("knex").Knex } knex
 */
exports.up = async function up(knex) {
  await knex.schema.alterTable('sellers', (table) => {
    table.string('seller_type', 10).notNullable().defaultTo('ASM')
  })
}

/**
 * @param { import("knex").Knex } knex
 */
exports.down = async function down(knex) {
  await knex.schema.alterTable('sellers', (table) => {
    table.dropColumn('seller_type')
  })
}
