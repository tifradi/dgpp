/**
 * @param { import("knex").Knex } knex
 */
exports.up = async function up(knex) {
  await knex.schema.createTable('countries', (table) => {
    table.string('id', 36).primary()
    table.string('name', 255).notNullable().unique()
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now())
  })

  await knex.schema.createTable('custodian_institutions', (table) => {
    table.string('id', 36).primary()
    table.string('name', 255).notNullable().unique()
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now())
  })

  await knex.schema.createTable('custodians', (table) => {
    table.string('id', 36).primary()
    // 'country' | 'institution' | 'institution_country' - which of the two
    // FKs below are expected to be set is enforced in the route handler,
    // not the DB (kept portable, no CHECK-constraint reliance).
    table.string('type', 20).notNullable()
    table
      .string('country_id', 36)
      .references('id')
      .inTable('countries')
      .onDelete('RESTRICT')
    table
      .string('institution_id', 36)
      .references('id')
      .inTable('custodian_institutions')
      .onDelete('RESTRICT')
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now())
  })
}

/**
 * @param { import("knex").Knex } knex
 */
exports.down = async function down(knex) {
  await knex.schema.dropTableIfExists('custodians')
  await knex.schema.dropTableIfExists('custodian_institutions')
  await knex.schema.dropTableIfExists('countries')
}
