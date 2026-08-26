const crypto = require('node:crypto')

/**
 * @param { import("knex").Knex } knex
 */
exports.up = async function up(knex) {
  await knex.schema.createTable('banks', (table) => {
    table.string('id', 36).primary()
    table.string('name', 255).notNullable().unique()
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now())
  })

  await knex.schema.createTable('bank_branches', (table) => {
    table.string('id', 36).primary()
    table
      .string('bank_id', 36)
      .notNullable()
      .references('id')
      .inTable('banks')
      .onDelete('CASCADE')
    table.string('name', 255).notNullable()
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now())
    table.unique(['bank_id', 'name'])
  })

  // Preserve existing bank accounts (e.g. Kilosa Kwetu Trading Ltd's NMB
  // and CRDB rows entered before this table existed): turn each distinct
  // free-text bank_name already on file into a bank + a "Head Office"
  // branch, and point the row at it, before dropping the text column.
  const existingAccounts = await knex('seller_bank_accounts').select('id', 'bank_name')
  const branchIdByBankName = new Map()

  for (const account of existingAccounts) {
    const key = account.bank_name.trim().toLowerCase()
    if (!branchIdByBankName.has(key)) {
      const bankId = crypto.randomUUID()
      await knex('banks').insert({ id: bankId, name: account.bank_name.trim() })
      const branchId = crypto.randomUUID()
      await knex('bank_branches').insert({ id: branchId, bank_id: bankId, name: 'Head Office' })
      branchIdByBankName.set(key, branchId)
    }
  }

  await knex.schema.alterTable('seller_bank_accounts', (table) => {
    table.string('bank_branch_id', 36)
  })

  for (const account of existingAccounts) {
    const key = account.bank_name.trim().toLowerCase()
    await knex('seller_bank_accounts')
      .where({ id: account.id })
      .update({ bank_branch_id: branchIdByBankName.get(key) })
  }

  await knex.schema.alterTable('seller_bank_accounts', (table) => {
    table.string('bank_branch_id', 36).notNullable().alter()
  })

  await knex.schema.alterTable('seller_bank_accounts', (table) => {
    table.foreign('bank_branch_id').references('id').inTable('bank_branches').onDelete('RESTRICT')
    table.dropColumn('bank_name')
  })
}

/**
 * @param { import("knex").Knex } knex
 */
exports.down = async function down(knex) {
  await knex.schema.alterTable('seller_bank_accounts', (table) => {
    table.string('bank_name', 255)
  })

  const rows = await knex('seller_bank_accounts')
    .join('bank_branches', 'seller_bank_accounts.bank_branch_id', 'bank_branches.id')
    .join('banks', 'bank_branches.bank_id', 'banks.id')
    .select('seller_bank_accounts.id as account_id', 'banks.name as bank_name')
  for (const row of rows) {
    await knex('seller_bank_accounts')
      .where({ id: row.account_id })
      .update({ bank_name: row.bank_name })
  }

  await knex.schema.alterTable('seller_bank_accounts', (table) => {
    table.dropForeign('bank_branch_id')
  })
  await knex.schema.alterTable('seller_bank_accounts', (table) => {
    table.string('bank_name', 255).notNullable().alter()
    table.dropColumn('bank_branch_id')
  })

  await knex.schema.dropTableIfExists('bank_branches')
  await knex.schema.dropTableIfExists('banks')
}
