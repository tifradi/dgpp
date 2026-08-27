import type { Knex } from 'knex'
import { nextId } from './db.js'
import { db } from './knex.js'

interface PostLedgerEntryInput {
  sellerId: string
  transactionDate: string
  description: string
  reference?: string | null
  amountDr?: number
  amountCr?: number
  invoiceId?: string | null
}

/**
 * The one place every route posts a ledger entry through, so the
 * CREDIT-on-raise / DEBIT-on-pay-or-apply convention can't drift between
 * call sites. Exactly one of amountDr/amountCr should be set.
 */
export async function postLedgerEntry(trx: Knex.Transaction, input: PostLedgerEntryInput): Promise<void> {
  await trx('creditor_ledger_entries').insert({
    id: nextId(),
    seller_id: input.sellerId,
    transaction_date: input.transactionDate,
    description: input.description,
    reference: input.reference ?? null,
    amount_dr: input.amountDr ?? null,
    amount_cr: input.amountCr ?? null,
    invoice_id: input.invoiceId ?? null,
    created_at: new Date(),
  })
}

/** Running balance owed to this seller: SUM(credit) - SUM(debit). */
export async function getCreditorBalance(sellerId: string): Promise<number> {
  const row = await db('creditor_ledger_entries')
    .where({ seller_id: sellerId })
    .sum({ credit: 'amount_cr', debit: 'amount_dr' })
    .first<{ credit: string | null; debit: string | null }>()
  return Number(row?.credit ?? 0) - Number(row?.debit ?? 0)
}
