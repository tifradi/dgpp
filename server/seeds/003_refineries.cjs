const crypto = require('node:crypto')

// The refinery referenced in the Gold Purchase Agreement sample the user
// shared - a real starting entry, more can be added via Registry -> Refineries.
const REFINERIES = [{ name: 'Eyes of Africa Limited', address: 'P.O. Box 1037, Dodoma, Tanzania' }]

/**
 * Idempotent and additive-only.
 * @param { import("knex").Knex } knex
 */
exports.seed = async function seed(knex) {
  for (const refinery of REFINERIES) {
    const existing = await knex('refineries').where({ name: refinery.name }).first()
    if (!existing) {
      await knex('refineries').insert({
        id: crypto.randomUUID(),
        name: refinery.name,
        address: refinery.address,
      })
    }
  }
}
