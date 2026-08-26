/**
 * @param { import("knex").Knex } knex
 */
exports.up = async function up(knex) {
  await knex.schema.createTable('transportation_permits', (table) => {
    table.string('id', 36).primary()
    table.string('permit_no', 100).notNullable().unique()
    table
      .string('seller_id', 36)
      .notNullable()
      .references('id')
      .inTable('sellers')
      .onDelete('RESTRICT')
    table.string('holder_name', 255).notNullable()
    table.string('mineral_type', 50).notNullable().defaultTo('Gold')
    table.decimal('net_weight_kg', 12, 5).notNullable()
    table.decimal('gross_weight_kg', 12, 5)
    table.string('produced_at', 100)
    table
      .string('region_id', 36)
      .references('id')
      .inTable('regions')
      .onDelete('SET NULL')
    table
      .string('district_id', 36)
      .references('id')
      .inTable('districts')
      .onDelete('SET NULL')
    table.string('mineral_market', 255)
    table.decimal('total_value_tzs', 20, 2)
    table.decimal('royalty_paid_tzs', 20, 2)
    table
      .string('refinery_id', 36)
      .notNullable()
      .references('id')
      .inTable('refineries')
      .onDelete('RESTRICT')
    table.string('route', 255)
    table.integer('validity_days')
    table.date('issued_date')
    table.string('authorized_officer_name', 255)
    // 'issued' | 'received_at_refinery' - flips once consolidated into a refinery_batches row.
    table.string('status', 30).notNullable().defaultTo('issued')
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now())
  })
}

/**
 * @param { import("knex").Knex } knex
 */
exports.down = async function down(knex) {
  await knex.schema.dropTableIfExists('transportation_permits')
}
