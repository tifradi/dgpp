/**
 * Ties each refinery result item to the specific permit it was assayed
 * from, so a batch's results can be shown grouped by permit number - a
 * permit isn't limited to one item (melting it can reveal more than one
 * mineral, e.g. Gold and Silver from the same permit).
 *
 * @param { import("knex").Knex } knex
 */
exports.up = async function up(knex) {
  await knex.schema.alterTable('refinery_result_items', (table) => {
    // Nullable - rows created before this change have no permit to backfill
    // from (a batch-level, not permit-level, item). The API requires this
    // for every item recorded going forward.
    table
      .string('permit_id', 36)
      .references('id')
      .inTable('transportation_permits')
      .onDelete('RESTRICT')
  })
}

/**
 * @param { import("knex").Knex } knex
 */
exports.down = async function down(knex) {
  await knex.schema.alterTable('refinery_result_items', (table) => {
    table.dropColumn('permit_id')
  })
}
