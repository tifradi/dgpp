/**
 * @param { import("knex").Knex } knex
 */
exports.up = async function up(knex) {
  await knex.schema.createTable('gold_holdings', (table) => {
    table.string('id', 36).primary()
    table
      .string('custodian_id', 36)
      .notNullable()
      .references('id')
      .inTable('custodians')
      .onDelete('RESTRICT')
    table.decimal('quantity_grams', 18, 4).notNullable()
    table.decimal('value_tzs', 20, 2)
    table.date('recorded_at').notNullable()
    table.text('notes')
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now())
  })
}

/**
 * @param { import("knex").Knex } knex
 */
exports.down = async function down(knex) {
  await knex.schema.dropTableIfExists('gold_holdings')
}
