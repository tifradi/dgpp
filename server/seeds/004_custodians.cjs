const crypto = require('node:crypto')

// Approved lists as given by the user - not a general-purpose world list.
const COUNTRIES = [
  'China',
  'France',
  'Germany',
  'Japan',
  'Netherlands',
  'Singapore',
  'Switzerland',
  'United Kingdom',
  'United States of America',
]

const INSTITUTIONS = ['BIS', 'BOE', 'Commercial Bank', 'FED', 'PBoC', 'Rand Refinery']

/**
 * Idempotent and additive-only.
 * @param { import("knex").Knex } knex
 */
exports.seed = async function seed(knex) {
  for (const name of COUNTRIES) {
    const existing = await knex('countries').where({ name }).first()
    if (!existing) {
      await knex('countries').insert({ id: crypto.randomUUID(), name })
    }
  }

  for (const name of INSTITUTIONS) {
    const existing = await knex('custodian_institutions').where({ name }).first()
    if (!existing) {
      await knex('custodian_institutions').insert({ id: crypto.randomUUID(), name })
    }
  }
}
