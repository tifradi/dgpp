/**
 * Scanned supporting documents attached to a gold registration / permit -
 * multiple per permit, each with its own description. stored_name is the
 * actual on-disk (multer) filename; file_name is the original name shown
 * to users.
 *
 * @param { import("knex").Knex } knex
 */
exports.up = async function up(knex) {
  await knex.schema.createTable('permit_documents', (table) => {
    table.string('id', 36).primary()
    table
      .string('permit_id', 36)
      .notNullable()
      .references('id')
      .inTable('transportation_permits')
      .onDelete('CASCADE')
    table.string('description', 255)
    table.string('file_name', 255).notNullable()
    table.string('stored_name', 255).notNullable()
    table.string('mime_type', 100)
    table.timestamp('uploaded_at').notNullable().defaultTo(knex.fn.now())
  })
}

/**
 * @param { import("knex").Knex } knex
 */
exports.down = async function down(knex) {
  await knex.schema.dropTableIfExists('permit_documents')
}
