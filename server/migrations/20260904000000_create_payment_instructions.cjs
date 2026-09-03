/**
 * The interface table between this app and the external payment system:
 * one row per invoice (prepayment or GPA settlement) that actually needs
 * cash disbursed. The external system polls the pending rows, pays them,
 * and reports back into this same table - see
 * server/src/routes/paymentInstructions.ts.
 *
 * Bank details are snapshotted here rather than joined live from
 * seller_bank_accounts, so a later change to the seller's accounts can't
 * retroactively alter an instruction already sitting in the interface
 * table.
 *
 * @param { import("knex").Knex } knex
 */
exports.up = async function up(knex) {
  await knex.schema.createTable('payment_instructions', (table) => {
    table.string('id', 36).primary()
    table
      .string('invoice_id', 36)
      .notNullable()
      .unique()
      .references('id')
      .inTable('invoices')
      .onDelete('RESTRICT')
    table
      .string('seller_id', 36)
      .notNullable()
      .references('id')
      .inTable('sellers')
      .onDelete('RESTRICT')
    table.decimal('amount_tzs', 20, 2).notNullable()
    table.string('bank_name', 255).notNullable()
    table.string('branch_name', 255).notNullable()
    table.string('account_no', 100).notNullable()
    table.string('account_holder_name', 255).notNullable()
    table.string('status', 20).notNullable().defaultTo('pending')
    table.string('external_reference', 255)
    table.text('feedback_notes')
    // Explicit .defaultTo(null) is required here: MariaDB's legacy rule
    // auto-assigns DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP to
    // the first otherwise-undefaulted TIMESTAMP column in a table, which
    // would silently mark every row "fed back" the instant it's inserted
    // (see agreement_approvals.approved_at for the same fix).
    table.timestamp('feedback_at').nullable().defaultTo(null)
    table.date('paid_date')
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now())
  })
}

/**
 * @param { import("knex").Knex } knex
 */
exports.down = async function down(knex) {
  await knex.schema.dropTableIfExists('payment_instructions')
}
