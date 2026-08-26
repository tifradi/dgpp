/**
 * @param { import("knex").Knex } knex
 */
exports.up = async function up(knex) {
  await knex.schema.createTable('role_assignments', (table) => {
    table.string('id', 36).primary()
    table
      .string('user_id', 36)
      .notNullable()
      .references('id')
      .inTable('users')
      .onDelete('RESTRICT')
    table
      .string('role_id', 36)
      .notNullable()
      .references('id')
      .inTable('roles')
      .onDelete('RESTRICT')
    table.unique(['user_id', 'role_id'])
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now())
  })
}

/**
 * @param { import("knex").Knex } knex
 */
exports.down = async function down(knex) {
  await knex.schema.dropTableIfExists('role_assignments')
}
