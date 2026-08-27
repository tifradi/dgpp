/**
 * Prepayment invoices (95% of a declared consignment, raised on
 * lsm_consignments creation) and standard invoices (100% of a GPA's
 * confirmed value, raised once refinery results are agreed) are kept as
 * separate, permanent records. A standard invoice's applied_to_invoice_id
 * points at the prepayment it relates to, for traceability - the actual
 * financial netting happens through creditor_ledger_entries.
 *
 * @param { import("knex").Knex } knex
 */
exports.up = async function up(knex) {
  await knex.schema.createTable('invoices', (table) => {
    table.string('id', 36).primary()
    table.string('invoice_no', 100).notNullable().unique()
    table
      .string('seller_id', 36)
      .notNullable()
      .references('id')
      .inTable('sellers')
      .onDelete('RESTRICT')
    table.string('invoice_type', 20).notNullable()
    table
      .string('consignment_id', 36)
      .references('id')
      .inTable('lsm_consignments')
      .onDelete('RESTRICT')
    table
      .string('agreement_id', 36)
      .references('id')
      .inTable('gold_purchase_agreements')
      .onDelete('RESTRICT')
    table
      .string('applied_to_invoice_id', 36)
      .references('id')
      .inTable('invoices')
      .onDelete('SET NULL')
    table.decimal('amount_tzs', 20, 2).notNullable()
    table.string('status', 20).notNullable().defaultTo('unpaid')
    table.date('paid_date')
    table.string('payment_reference', 255)
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now())
  })
}

/**
 * @param { import("knex").Knex } knex
 */
exports.down = async function down(knex) {
  await knex.schema.dropTableIfExists('invoices')
}
