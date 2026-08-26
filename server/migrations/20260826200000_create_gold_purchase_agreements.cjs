/**
 * @param { import("knex").Knex } knex
 */
exports.up = async function up(knex) {
  await knex.schema.createTable('gold_purchase_agreements', (table) => {
    table.string('id', 36).primary()
    table.string('agreement_no', 100).notNullable().unique()
    table
      .string('result_id', 36)
      .notNullable()
      .unique()
      .references('id')
      .inTable('refinery_results')
      .onDelete('RESTRICT')
    table
      .string('seller_id', 36)
      .notNullable()
      .references('id')
      .inTable('sellers')
      .onDelete('RESTRICT')
    table
      .string('seller_bank_account_id', 36)
      .notNullable()
      .references('id')
      .inTable('seller_bank_accounts')
      .onDelete('RESTRICT')
    table.string('to_region', 100)
    table.string('total_value_words', 500)
    table.date('declaration_date')
    table.string('government_witness_name', 255)
    table.string('government_witness_position', 255)
    table.date('government_witness_date')
    table.date('refinery_ack_date')
    table.string('bank_official_name', 255)
    table.string('bank_official_position', 255)
    table.date('bank_official_date')
    // Reuses the same 4-stage payment tracker as the (older, simplified)
    // client-registration process: received -> verification ->
    // processing_payment -> payment_completed.
    table.string('stage', 30).notNullable().defaultTo('received')
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now())
    table.timestamp('updated_at').notNullable().defaultTo(knex.fn.now())
  })
}

/**
 * @param { import("knex").Knex } knex
 */
exports.down = async function down(knex) {
  await knex.schema.dropTableIfExists('gold_purchase_agreements')
}
