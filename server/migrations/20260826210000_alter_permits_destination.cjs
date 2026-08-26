/**
 * Registered gold can move to a refinery OR to another (larger) seller
 * who consolidates further before it eventually reaches a refinery.
 * Also renames the in-flight status values to match the domain language
 * used for this ("in transit" while moving, "received" once the
 * destination has taken custody) - existing rows are remapped, not lost.
 *
 * @param { import("knex").Knex } knex
 */
exports.up = async function up(knex) {
  await knex.schema.alterTable('transportation_permits', (table) => {
    table.string('destination_type', 20).notNullable().defaultTo('refinery')
    table
      .string('destination_seller_id', 36)
      .references('id')
      .inTable('sellers')
      .onDelete('RESTRICT')
  })

  await knex.schema.alterTable('transportation_permits', (table) => {
    table.string('refinery_id', 36).nullable().alter()
  })

  await knex('transportation_permits').where({ status: 'issued' }).update({ status: 'in_transit' })
  await knex('transportation_permits')
    .where({ status: 'received_at_refinery' })
    .update({ status: 'received' })
}

/**
 * @param { import("knex").Knex } knex
 */
exports.down = async function down(knex) {
  await knex('transportation_permits').where({ status: 'in_transit' }).update({ status: 'issued' })
  await knex('transportation_permits')
    .where({ status: 'received' })
    .update({ status: 'received_at_refinery' })

  await knex.schema.alterTable('transportation_permits', (table) => {
    table.string('refinery_id', 36).notNullable().alter()
  })

  await knex.schema.alterTable('transportation_permits', (table) => {
    table.dropForeign('destination_seller_id')
  })
  await knex.schema.alterTable('transportation_permits', (table) => {
    table.dropColumn('destination_seller_id')
    table.dropColumn('destination_type')
  })
}
