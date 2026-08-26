const crypto = require('node:crypto')

/**
 * Per-mineral line items for a refinery result (Gold/Silver/... each with
 * their own weight/purity/price), matching the GPA form's valuation table.
 * refinery_results keeps its existing columns as server-computed
 * aggregates across items - gold_purchase_agreements reads those and
 * needs no changes. Backfills one Gold item per existing result row so no
 * history is lost.
 *
 * @param { import("knex").Knex } knex
 */
exports.up = async function up(knex) {
  await knex.schema.createTable('refinery_result_items', (table) => {
    table.string('id', 36).primary()
    table
      .string('result_id', 36)
      .notNullable()
      .references('id')
      .inTable('refinery_results')
      .onDelete('CASCADE')
    table
      .string('mineral_type_id', 36)
      .notNullable()
      .references('id')
      .inTable('mineral_types')
      .onDelete('RESTRICT')
    table.decimal('melted_weight_grams', 14, 4).notNullable()
    table.decimal('purity_percent', 6, 3).notNullable()
    table.decimal('price_per_gram_tzs', 20, 2)
    table.decimal('fine_weight_grams', 14, 4).notNullable()
    table.decimal('total_value_tzs', 20, 2)
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now())
  })

  const goldType = await knex('mineral_types').whereRaw('LOWER(name) = ?', ['gold']).first()
  if (goldType) {
    const existingResults = await knex('refinery_results').select(
      'id',
      'melted_weight_grams',
      'purity_percent',
      'price_per_gram_tzs',
      'fine_weight_grams',
      'total_value_tzs',
    )
    for (const result of existingResults) {
      await knex('refinery_result_items').insert({
        id: crypto.randomUUID(),
        result_id: result.id,
        mineral_type_id: goldType.id,
        melted_weight_grams: result.melted_weight_grams,
        purity_percent: result.purity_percent,
        price_per_gram_tzs: result.price_per_gram_tzs,
        fine_weight_grams: result.fine_weight_grams,
        total_value_tzs: result.total_value_tzs,
      })
    }
  }
}

/**
 * @param { import("knex").Knex } knex
 */
exports.down = async function down(knex) {
  await knex.schema.dropTableIfExists('refinery_result_items')
}
