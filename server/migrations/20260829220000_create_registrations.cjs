/**
 * Client gold registrations - previously an in-memory demo store, now real
 * persistence since these can also arrive automatically from an external
 * registration system (see routes/registrationIngest.ts). source_ref holds
 * that external system's own record id so a repeated push is recognized
 * instead of duplicated; it's null for records entered manually in this app.
 *
 * @param { import("knex").Knex } knex
 */
exports.up = async function up(knex) {
  await knex.schema.createTable('registrations', (table) => {
    table.string('id', 36).primary()
    table.string('source_ref', 100).unique()
    table.string('client_name', 255).notNullable()
    table.string('client_contact', 255).notNullable()
    table.string('refinery_name', 255).notNullable()
    table.decimal('gold_weight_grams', 14, 4).notNullable()
    table.decimal('assay_purity_percent', 6, 3).notNullable()
    table.text('assay_notes')
    table.string('decision', 20).notNullable()
    table.string('signed_form_file_name', 255)
    table.string('signed_form_stored_name', 255)
    // 'received' -> 'verification' -> 'processing_payment' -> 'payment_completed'
    table.string('stage', 20).notNullable().defaultTo('received')
    table.decimal('payment_amount', 20, 2)
    table.timestamp('submitted_at').notNullable().defaultTo(knex.fn.now())
  })
}

/**
 * @param { import("knex").Knex } knex
 */
exports.down = async function down(knex) {
  await knex.schema.dropTableIfExists('registrations')
}
