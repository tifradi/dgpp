/**
 * Refinery staff (Refinery Receiving / Refinery Results roles) work at one
 * specific refinery - this scopes their access rather than letting anyone
 * with the role act on any refinery's batches.
 *
 * @param { import("knex").Knex } knex
 */
exports.up = async function up(knex) {
  await knex.schema.alterTable('users', (table) => {
    table
      .string('refinery_id', 36)
      .references('id')
      .inTable('refineries')
      .onDelete('SET NULL')
  })
}

/**
 * @param { import("knex").Knex } knex
 */
exports.down = async function down(knex) {
  await knex.schema.alterTable('users', (table) => {
    table.dropColumn('refinery_id')
  })
}
