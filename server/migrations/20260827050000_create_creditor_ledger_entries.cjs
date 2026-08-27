/**
 * Append-only running ledger per seller (ASM and LSM alike, per "these
 * Gold sellers ASM and LSM have to be treated as creditors as well") -
 * CREDIT when an invoice/agreement is raised (BOT owes more), DEBIT when
 * an amount is paid or a prepayment is applied against a standard invoice
 * (BOT owes less). Balance = SUM(credit) - SUM(debit); this is the source
 * of truth for "amount owed", not a diff between invoice face values.
 *
 * @param { import("knex").Knex } knex
 */
exports.up = async function up(knex) {
  await knex.schema.createTable('creditor_ledger_entries', (table) => {
    table.string('id', 36).primary()
    table
      .string('seller_id', 36)
      .notNullable()
      .references('id')
      .inTable('sellers')
      .onDelete('RESTRICT')
    table.date('transaction_date').notNullable()
    table.string('description', 255).notNullable()
    table.string('reference', 255)
    table.decimal('amount_dr', 20, 2)
    table.decimal('amount_cr', 20, 2)
    table
      .string('invoice_id', 36)
      .references('id')
      .inTable('invoices')
      .onDelete('SET NULL')
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now())
  })
}

/**
 * @param { import("knex").Knex } knex
 */
exports.down = async function down(knex) {
  await knex.schema.dropTableIfExists('creditor_ledger_entries')
}
