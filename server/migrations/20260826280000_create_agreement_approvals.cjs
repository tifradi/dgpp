const crypto = require('node:crypto')

const VERIFIER2 = 5_000_000_000
const VERIFIER3 = 10_000_000_000

function requiredFinalRole(totalValueTzs) {
  if (totalValueTzs === null || totalValueTzs === undefined) return 'Deputy Governor EFP'
  const value = Number(totalValueTzs)
  if (value <= VERIFIER2) return 'Verifier2'
  if (value <= VERIFIER3) return 'Verifier3'
  return 'Deputy Governor EFP'
}

/**
 * Maker-checker-approver payment chain: GFO verifies -> Verifier1 reviews
 * -> a final approver chosen by TZS thresholds. Backfills approval rows
 * for any agreements already on file so they don't look incomplete under
 * the new model - see dgpp_project_setup memory's data-safety norm.
 *
 * @param { import("knex").Knex } knex
 */
exports.up = async function up(knex) {
  await knex.schema.createTable('agreement_approvals', (table) => {
    table.string('id', 36).primary()
    table
      .string('agreement_id', 36)
      .notNullable()
      .references('id')
      .inTable('gold_purchase_agreements')
      .onDelete('RESTRICT')
    table.string('step', 20).notNullable()
    table.string('required_role', 100).notNullable()
    table
      .string('approved_by_user_id', 36)
      .references('id')
      .inTable('users')
      .onDelete('SET NULL')
    // Explicit .defaultTo(null) is required here: MariaDB's legacy rule
    // auto-assigns DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP to
    // the first otherwise-undefaulted TIMESTAMP column in a table, which
    // would silently mark every row "approved" the instant it's inserted.
    table.timestamp('approved_at').nullable().defaultTo(null)
    table.text('notes')
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now())
    table.unique(['agreement_id', 'step'])
  })

  const agreements = await knex('gold_purchase_agreements as a')
    .join('refinery_results as r', 'a.result_id', 'r.id')
    .select('a.id', 'a.stage', 'a.updated_at', 'r.total_value_tzs')

  const BACKFILL_NOTE = 'Backfilled - approved via the legacy demo advance-stage flow before the approval chain existed.'
  const gfoDoneAt = ['verification', 'processing_payment', 'payment_completed']
  const restDoneAt = ['processing_payment', 'payment_completed']

  for (const agreement of agreements) {
    const finalRole = requiredFinalRole(agreement.total_value_tzs)
    const steps = [
      { step: 'gfo', required_role: 'GFO', done: gfoDoneAt.includes(agreement.stage) },
      { step: 'verifier1', required_role: 'Verifier1', done: restDoneAt.includes(agreement.stage) },
      { step: 'final', required_role: finalRole, done: restDoneAt.includes(agreement.stage) },
    ]
    for (const s of steps) {
      await knex('agreement_approvals').insert({
        id: crypto.randomUUID(),
        agreement_id: agreement.id,
        step: s.step,
        required_role: s.required_role,
        approved_by_user_id: null,
        approved_at: s.done ? agreement.updated_at : null,
        notes: s.done ? BACKFILL_NOTE : null,
      })
    }
  }
}

/**
 * @param { import("knex").Knex } knex
 */
exports.down = async function down(knex) {
  await knex.schema.dropTableIfExists('agreement_approvals')
}
