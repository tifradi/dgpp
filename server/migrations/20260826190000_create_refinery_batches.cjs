/**
 * @param { import("knex").Knex } knex
 */
exports.up = async function up(knex) {
  await knex.schema.createTable('refinery_batches', (table) => {
    table.string('id', 36).primary()
    table.string('batch_ref', 100).notNullable().unique()
    table
      .string('refinery_id', 36)
      .notNullable()
      .references('id')
      .inTable('refineries')
      .onDelete('RESTRICT')
    table
      .string('seller_id', 36)
      .notNullable()
      .references('id')
      .inTable('sellers')
      .onDelete('RESTRICT')
    table.string('gold_type', 100)
    table.decimal('received_weight_grams', 14, 4).notNullable()
    table.date('received_at').notNullable()
    // 'received' -> 'agreed' | 'disputed', set once a refinery_results row is recorded.
    table.string('status', 20).notNullable().defaultTo('received')
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now())
  })

  await knex.schema.createTable('refinery_batch_permits', (table) => {
    table.string('id', 36).primary()
    table
      .string('batch_id', 36)
      .notNullable()
      .references('id')
      .inTable('refinery_batches')
      .onDelete('CASCADE')
    table
      .string('permit_id', 36)
      .notNullable()
      .references('id')
      .inTable('transportation_permits')
      .onDelete('RESTRICT')
    table.unique(['batch_id', 'permit_id'])
  })

  await knex.schema.createTable('refinery_results', (table) => {
    table.string('id', 36).primary()
    table
      .string('batch_id', 36)
      .notNullable()
      .references('id')
      .inTable('refinery_batches')
      .onDelete('CASCADE')
    table.decimal('melted_weight_grams', 14, 4).notNullable()
    table.decimal('purity_percent', 6, 3).notNullable()
    table.decimal('fine_weight_grams', 14, 4).notNullable()
    table.decimal('price_per_gram_tzs', 14, 2)
    table.decimal('total_value_tzs', 20, 2)
    // 'agreed' | 'disputed' - the seller's decision on this result.
    table.string('decision', 20).notNullable()
    table.date('result_date').notNullable()
    table.text('notes')
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now())
  })
}

/**
 * @param { import("knex").Knex } knex
 */
exports.down = async function down(knex) {
  await knex.schema.dropTableIfExists('refinery_results')
  await knex.schema.dropTableIfExists('refinery_batch_permits')
  await knex.schema.dropTableIfExists('refinery_batches')
}
