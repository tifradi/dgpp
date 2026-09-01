/**
 * Retires the "Client Registration" tracker - a disconnected, manually
 * entered record with no link to the real registration -> receiving ->
 * assay -> agreement -> payment pipeline. Replaced by the permit-based
 * Permit Tracker, which reads that real pipeline directly instead of
 * duplicating it in a separate table.
 *
 * @param { import("knex").Knex } knex
 */
exports.up = async function up(knex) {
  await knex.schema.dropTableIfExists('registrations')
}

/**
 * @param { import("knex").Knex } knex
 */
exports.down = async function down(knex) {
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
    table.string('stage', 20).notNullable().defaultTo('received')
    table.decimal('payment_amount', 20, 2)
    table.timestamp('submitted_at').notNullable().defaultTo(knex.fn.now())
  })
}
