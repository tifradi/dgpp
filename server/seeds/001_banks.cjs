const crypto = require('node:crypto')

const BANKS = [
  { name: 'NMB Bank Plc', branches: ['Dodoma Branch', 'Dar es Salaam Main Branch', 'Mbeya Branch'] },
  { name: 'CRDB Bank Plc', branches: ['Dodoma Branch', 'Dar es Salaam Branch', 'Mbeya Branch'] },
  { name: 'National Bank of Commerce (NBC)', branches: ['Dodoma Branch', 'Dar es Salaam Branch'] },
  { name: 'Stanbic Bank Tanzania', branches: ['Dar es Salaam Branch'] },
  { name: 'Standard Chartered Bank Tanzania', branches: ['Dar es Salaam Branch'] },
  { name: 'Exim Bank (Tanzania)', branches: ['Dodoma Branch', 'Dar es Salaam Branch'] },
  { name: 'Akiba Commercial Bank', branches: ['Dodoma Branch'] },
  { name: 'Bank of Africa Tanzania', branches: ['Dar es Salaam Branch'] },
]

/**
 * Idempotent and additive-only: never deletes rows, so it's safe to run
 * alongside data that migrations may already have created (e.g. banks
 * backfilled from pre-existing seller bank accounts).
 * @param { import("knex").Knex } knex
 */
exports.seed = async function seed(knex) {
  for (const bank of BANKS) {
    let bankRow = await knex('banks').where({ name: bank.name }).first()
    if (!bankRow) {
      const bankId = crypto.randomUUID()
      await knex('banks').insert({ id: bankId, name: bank.name })
      bankRow = { id: bankId }
    }

    for (const branchName of bank.branches) {
      const existingBranch = await knex('bank_branches')
        .where({ bank_id: bankRow.id, name: branchName })
        .first()
      if (!existingBranch) {
        await knex('bank_branches').insert({
          id: crypto.randomUUID(),
          bank_id: bankRow.id,
          name: branchName,
        })
      }
    }
  }
}
