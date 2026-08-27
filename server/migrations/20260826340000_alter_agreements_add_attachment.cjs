/**
 * Lets a scanned/signed copy of the Gold Purchase Agreement be attached to
 * the record - attachment_stored_name is the actual on-disk (multer)
 * filename used to read the file back; attachment_file_name is the
 * original name shown to users.
 *
 * @param { import("knex").Knex } knex
 */
exports.up = async function up(knex) {
  await knex.schema.alterTable('gold_purchase_agreements', (table) => {
    table.string('attachment_file_name', 255)
    table.string('attachment_stored_name', 255)
  })
}

/**
 * @param { import("knex").Knex } knex
 */
exports.down = async function down(knex) {
  await knex.schema.alterTable('gold_purchase_agreements', (table) => {
    table.dropColumn('attachment_file_name')
    table.dropColumn('attachment_stored_name')
  })
}
