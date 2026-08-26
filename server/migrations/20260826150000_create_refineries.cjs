/**
 * @param { import("knex").Knex } knex
 */
exports.up = async function up(knex) {
  await knex.schema.createTable('refineries', (table) => {
    table.string('id', 36).primary()
    table.string('name', 255).notNullable().unique()
    table.string('address', 255)
    table.string('phone', 50)
    table.string('email', 255)
    table.string('status', 20).notNullable().defaultTo('active')
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now())
  })
}

/**
 * @param { import("knex").Knex } knex
 */
exports.down = async function down(knex) {
  await knex.schema.dropTableIfExists('refineries')
}
