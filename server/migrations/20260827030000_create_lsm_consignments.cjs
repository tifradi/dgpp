/**
 * A consignment an LSM seller intends to send to a refinery - recording it
 * is what triggers the 95% prepayment invoice. One permit backs at most
 * one consignment.
 *
 * @param { import("knex").Knex } knex
 */
exports.up = async function up(knex) {
  await knex.schema.createTable('lsm_consignments', (table) => {
    table.string('id', 36).primary()
    table
      .string('seller_id', 36)
      .notNullable()
      .references('id')
      .inTable('sellers')
      .onDelete('RESTRICT')
    table
      .string('permit_id', 36)
      .notNullable()
      .unique()
      .references('id')
      .inTable('transportation_permits')
      .onDelete('RESTRICT')
    table
      .string('mineral_type_id', 36)
      .notNullable()
      .references('id')
      .inTable('mineral_types')
      .onDelete('RESTRICT')
    table.decimal('price_per_gram_tzs', 20, 2).notNullable()
    table.decimal('weight_grams', 14, 3).notNullable()
    table.decimal('total_value_tzs', 20, 2).notNullable()
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now())
  })
}

/**
 * @param { import("knex").Knex } knex
 */
exports.down = async function down(knex) {
  await knex.schema.dropTableIfExists('lsm_consignments')
}
