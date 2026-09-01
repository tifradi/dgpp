/**
 * Turns a refinery batch's receiving step into an actual receipt: header
 * fields (reference, time, who brought it, who witnessed, refinery rep) plus
 * a witnessed gross/net weight per permit instead of one manual batch total.
 * gold_type is left in place (never dropped) but the app stops writing to
 * it - historical values are preserved.
 *
 * @param { import("knex").Knex } knex
 */
exports.up = async function up(knex) {
  await knex.schema.alterTable('refinery_batches', (table) => {
    table.string('reference', 100)
    // Plain "HH:MM" string, like other simple fields in this schema - avoids
    // TIME-type timezone/serialization surprises for a value that's really
    // just display text.
    table.string('received_time', 5)
    table.string('brought_by_name', 255)
    table.string('witness_name', 255)
    table.string('refinery_representative_name', 255)
  })

  await knex.schema.alterTable('refinery_batch_permits', (table) => {
    // Nullable - existing rows predate this; the API requires both for
    // every new insert going forward.
    table.decimal('witnessed_gross_weight_grams', 14, 4)
    table.decimal('witnessed_net_weight_grams', 14, 4)
  })
}

/**
 * @param { import("knex").Knex } knex
 */
exports.down = async function down(knex) {
  await knex.schema.alterTable('refinery_batch_permits', (table) => {
    table.dropColumn('witnessed_gross_weight_grams')
    table.dropColumn('witnessed_net_weight_grams')
  })

  await knex.schema.alterTable('refinery_batches', (table) => {
    table.dropColumn('reference')
    table.dropColumn('received_time')
    table.dropColumn('brought_by_name')
    table.dropColumn('witness_name')
    table.dropColumn('refinery_representative_name')
  })
}
