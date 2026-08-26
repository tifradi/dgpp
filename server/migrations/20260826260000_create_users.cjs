/**
 * @param { import("knex").Knex } knex
 */
exports.up = async function up(knex) {
  await knex.schema.createTable('users', (table) => {
    table.string('id', 36).primary()
    table.string('name', 255).notNullable()
    table.string('email', 255).notNullable().unique()
    table.string('phone', 30)
    table.string('password_hash', 255).notNullable()
    // 'active' | 'disabled' - disabled users can no longer authenticate.
    table.string('status', 20).notNullable().defaultTo('active')
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now())
  })
}

/**
 * @param { import("knex").Knex } knex
 */
exports.down = async function down(knex) {
  await knex.schema.dropTableIfExists('users')
}
