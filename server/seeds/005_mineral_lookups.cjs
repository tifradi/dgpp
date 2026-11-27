const crypto = require('node:crypto')

const MINERAL_TYPES = ['Gold', 'Silver']

// Markets referenced in the sample Gold Purchase Agreement documents.
const MINERAL_MARKETS = ['Chunya Mineral Market', 'Songwe Mineral Market', 'Mbeya Mineral Market']

/**
 * Idempotent and additive-only.
 * @param { import("knex").Knex } knex
 */
exports.seed = async function seed(knex) {
  for (const name of MINERAL_TYPES) {
    const existing = await knex('mineral_types').whereRaw('LOWER(??) = ?', ['name', name.toLowerCase()]).first()
    if (!existing) {
      await knex('mineral_types').insert({ id: crypto.randomUUID(), name })
    }
  }

  for (const name of MINERAL_MARKETS) {
    const existing = await knex('mineral_markets').whereRaw('LOWER(??) = ?', ['name', name.toLowerCase()]).first()
    if (!existing) {
      await knex('mineral_markets').insert({ id: crypto.randomUUID(), name })
    }
  }
}
