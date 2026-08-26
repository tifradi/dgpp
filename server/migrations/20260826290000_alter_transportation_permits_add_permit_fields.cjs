/**
 * Fields present on every real Minerals Transportation Permit (Mining
 * Commission form, per the Mining (Mineral and Gem Houses) Regulations,
 * 2019) that weren't captured yet: fees/levies, a custody control, a
 * payment reference, holder identity, and a couple of date/weight
 * nuances. Purely additive - no existing data to backfill.
 *
 * @param { import("knex").Knex } knex
 */
exports.up = async function up(knex) {
  await knex.schema.alterTable('transportation_permits', (table) => {
    table.string('holder_license_no', 100)
    table.string('holder_address', 255)
    table.integer('package_count')
    table.decimal('processing_weight_before_kg', 12, 5)
    table.decimal('processing_weight_after_kg', 12, 5)
    table.date('purchase_period_from')
    table.date('purchase_period_to')
    table.decimal('hiv_levy_tzs', 20, 2)
    table.decimal('cif_paid_tzs', 20, 2)
    table.string('receipt_no', 255)
    table.string('mc_seals_no', 255)
  })
}

/**
 * @param { import("knex").Knex } knex
 */
exports.down = async function down(knex) {
  await knex.schema.alterTable('transportation_permits', (table) => {
    table.dropColumn('holder_license_no')
    table.dropColumn('holder_address')
    table.dropColumn('package_count')
    table.dropColumn('processing_weight_before_kg')
    table.dropColumn('processing_weight_after_kg')
    table.dropColumn('purchase_period_from')
    table.dropColumn('purchase_period_to')
    table.dropColumn('hiv_levy_tzs')
    table.dropColumn('cif_paid_tzs')
    table.dropColumn('receipt_no')
    table.dropColumn('mc_seals_no')
  })
}
