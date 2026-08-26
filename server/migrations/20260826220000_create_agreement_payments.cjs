/**
 * @param { import("knex").Knex } knex
 */
exports.up = async function up(knex) {
  await knex.schema.createTable('agreement_payments', (table) => {
    table.string('id', 36).primary()
    table
      .string('agreement_id', 36)
      .notNullable()
      .unique()
      .references('id')
      .inTable('gold_purchase_agreements')
      .onDelete('RESTRICT')
    table.decimal('amount_tzs', 20, 2).notNullable()
    table.date('paid_date').notNullable()
    table.string('payment_reference', 255)
    table.string('paid_by', 255)
    table.text('notes')
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now())
  })
}

/**
 * @param { import("knex").Knex } knex
 */
exports.down = async function down(knex) {
  await knex.schema.dropTableIfExists('agreement_payments')
}
