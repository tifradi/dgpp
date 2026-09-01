/**
 * @param { import("knex").Knex } knex
 */
exports.up = async function up(knex) {
  await knex.schema.alterTable('permit_documents', (table) => {
    // 'permit' | 'receipt' | 'other'
    table.string('document_type', 20).notNullable().defaultTo('other')
  })
}

/**
 * @param { import("knex").Knex } knex
 */
exports.down = async function down(knex) {
  await knex.schema.alterTable('permit_documents', (table) => {
    table.dropColumn('document_type')
  })
}
