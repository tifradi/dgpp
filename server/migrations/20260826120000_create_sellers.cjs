/**
 * @param { import("knex").Knex } knex
 */
exports.up = async function up(knex) {
  await knex.schema.createTable('sellers', (table) => {
    table.string('id', 36).primary()
    table.string('name', 255).notNullable()
    table.string('mining_dealer_license_no', 100).notNullable().unique()
    table.string('tin_vrn_no', 100).notNullable()
    table.string('postal_address', 255)
    table.string('region', 100)
    table.string('phone', 50)
    table.string('email', 255)
    table.string('status', 20).notNullable().defaultTo('active')
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now())
    table.timestamp('updated_at').notNullable().defaultTo(knex.fn.now())
  })

  await knex.schema.createTable('seller_bank_accounts', (table) => {
    table.string('id', 36).primary()
    table
      .string('seller_id', 36)
      .notNullable()
      .references('id')
      .inTable('sellers')
      .onDelete('CASCADE')
    table.string('bank_name', 255).notNullable()
    table.string('account_no', 100).notNullable()
    table.string('account_holder_name', 255).notNullable()
    table.boolean('is_primary').notNullable().defaultTo(false)
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now())
  })
}

/**
 * @param { import("knex").Knex } knex
 */
exports.down = async function down(knex) {
  await knex.schema.dropTableIfExists('seller_bank_accounts')
  await knex.schema.dropTableIfExists('sellers')
}
