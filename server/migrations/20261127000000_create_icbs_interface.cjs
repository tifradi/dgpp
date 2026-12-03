/**
 * iCBS integration: payment instructions are copied into iCBS's own
 * SYM50.DGPP_INTERFACE table (a second database, see src/lib/icbs.ts),
 * and iCBS writes the payment outcome back into that row.
 *
 *  - icbs_settings: single-row setup ("DGPP setup") holding the iCBS GL
 *    codes every interface row needs - the debit account that funds gold
 *    purchases, the credit side and routing codes - plus the
 *    TRANSACTION_STATUS values iCBS uses to report paid / failed. Kept in
 *    the database (not .env) so an Administrator can maintain it from the
 *    UI.
 *  - banks.code: iCBS's 6-character BEN_BANK code for the beneficiary bank.
 *  - payment_instructions: who originated / verified the payment (sent as
 *    ORIGINATING_OFFICER / VERIFYING_OFFICER) and the outbox state of the
 *    copy to iCBS, so a failed push is retried and never duplicated.
 *
 * @param { import("knex").Knex } knex
 */
exports.up = async function up(knex) {
  await knex.schema.createTable('icbs_settings', (table) => {
    table.string('id', 20).primary()
    table.boolean('enabled').notNullable().defaultTo(false)
    // Debit side - the account paying for gold purchases.
    table.string('dr_business_unit', 6)
    table.string('dr_account_code', 15)
    table.string('dr_client_no', 6)
    table.string('dr_activity_code', 13)
    table.string('dr_future_seg', 6)
    // Credit side.
    table.string('cr_business_unit', 6)
    table.string('cr_account_code', 15)
    table.string('cr_client_no', 6)
    table.string('cr_activity_code', 13)
    table.string('ben_future_seg', 6)
    // Routing.
    table.string('payment_method', 15)
    table.string('transaction_type', 4)
    table.string('source_module', 2)
    table.string('ws_id', 15)
    table.string('currency_code', 3).notNullable().defaultTo('TZS')
    table.string('initial_status', 1).notNullable().defaultTo('V')
    // Comma-separated TRANSACTION_STATUS values iCBS sets on the outcome.
    table.string('paid_statuses', 50)
    table.string('failed_statuses', 50)
    table
      .string('updated_by_user_id', 36)
      .references('id')
      .inTable('users')
      .onDelete('SET NULL')
    // .defaultTo(null): see agreement_approvals.approved_at (MariaDB rule).
    table.timestamp('updated_at').nullable().defaultTo(null)
  })
  await knex('icbs_settings').insert({ id: 'default' })

  await knex.schema.alterTable('banks', (table) => {
    table.string('code', 6)
  })

  await knex.schema.alterTable('payment_instructions', (table) => {
    table.string('originating_user_id', 36).references('id').inTable('users').onDelete('SET NULL')
    table.string('verifying_user_id', 36).references('id').inTable('users').onDelete('SET NULL')
    table.timestamp('icbs_pushed_at').nullable().defaultTo(null)
    table.integer('icbs_push_attempts').notNullable().defaultTo(0)
    table.string('icbs_last_error', 500)
  })
}

/**
 * @param { import("knex").Knex } knex
 */
exports.down = async function down(knex) {
  await knex.schema.alterTable('payment_instructions', (table) => {
    table.dropForeign('originating_user_id')
    table.dropForeign('verifying_user_id')
  })
  await knex.schema.alterTable('payment_instructions', (table) => {
    table.dropColumn('originating_user_id')
    table.dropColumn('verifying_user_id')
    table.dropColumn('icbs_pushed_at')
    table.dropColumn('icbs_push_attempts')
    table.dropColumn('icbs_last_error')
  })
  await knex.schema.alterTable('banks', (table) => {
    table.dropColumn('code')
  })
  await knex.schema.dropTableIfExists('icbs_settings')
}
