/**
 * Daily reference price per mineral (TZS/gram) - published by the Mining
 * Commission per the GPA form's own footnote. Looked up by the refinery
 * results form so price entry isn't manual per submission.
 *
 * @param { import("knex").Knex } knex
 */
exports.up = async function up(knex) {
  await knex.schema.createTable('mineral_prices', (table) => {
    table.string('id', 36).primary()
    table
      .string('mineral_type_id', 36)
      .notNullable()
      .references('id')
      .inTable('mineral_types')
      .onDelete('RESTRICT')
    table.date('price_date').notNullable()
    table.decimal('price_per_gram_tzs', 20, 2).notNullable()
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now())
    table.unique(['mineral_type_id', 'price_date'])
  })
}

/**
 * @param { import("knex").Knex } knex
 */
exports.down = async function down(knex) {
  await knex.schema.dropTableIfExists('mineral_prices')
}
