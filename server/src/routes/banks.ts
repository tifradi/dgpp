import { Router } from 'express'
import { nextId } from '../lib/db.js'
import { db } from '../lib/knex.js'

const router = Router()

interface BankRow {
  id: string
  name: string
  // SWIFT/BIC, sent to iCBS as SUPPLIER_BIC_CODE - required before a
  // payment to this bank can be sent.
  bic_code: string | null
  created_at: Date
}

interface BankBranchRow {
  id: string
  bank_id: string
  name: string
  created_at: Date
}

function toBank(row: BankRow, branches: BankBranchRow[]) {
  return {
    id: row.id,
    name: row.name,
    bicCode: row.bic_code,
    createdAt: row.created_at,
    branches: branches.map((b) => ({ id: b.id, name: b.name })),
  }
}

router.get('/', async (_req, res) => {
  const banks = await db<BankRow>('banks').orderBy('name', 'asc')
  const branches = banks.length
    ? await db<BankBranchRow>('bank_branches')
        .whereIn(
          'bank_id',
          banks.map((b) => b.id),
        )
        .orderBy('name', 'asc')
    : []
  res.json(banks.map((b) => toBank(b, branches.filter((br) => br.bank_id === b.id))))
})

router.get('/:id', async (req, res) => {
  const bank = await db<BankRow>('banks').where({ id: req.params.id }).first()
  if (!bank) {
    res.status(404).json({ message: 'Bank not found' })
    return
  }
  const branches = await db<BankBranchRow>('bank_branches')
    .where({ bank_id: bank.id })
    .orderBy('name', 'asc')
  res.json(toBank(bank, branches))
})

function parseBicCode(code: unknown): { ok: true; value: string | null } | { ok: false; message: string } {
  if (code === undefined || code === null || (typeof code === 'string' && !code.trim())) return { ok: true, value: null }
  if (typeof code !== 'string') return { ok: false, message: 'BIC code must be text' }
  const value = code.trim().toUpperCase()
  // SWIFT/BIC: 4 bank + 2 country + 2 location (+ optional 3 branch).
  if (!/^[A-Z0-9]{8}([A-Z0-9]{3})?$/.test(value)) {
    return { ok: false, message: 'BIC code must be 8 or 11 letters/digits (e.g. CORUTZTZ)' }
  }
  return { ok: true, value }
}

router.post('/', async (req, res) => {
  const { name, bicCode } = req.body ?? {}
  if (typeof name !== 'string' || !name.trim()) {
    res.status(400).json({ message: 'Bank name is required' })
    return
  }
  const parsedCode = parseBicCode(bicCode)
  if (!parsedCode.ok) {
    res.status(400).json({ message: parsedCode.message })
    return
  }

  const existing = await db<BankRow>('banks')
    .whereRaw('LOWER(??) = ?', ['name', name.trim().toLowerCase()])
    .first()
  if (existing) {
    res.status(409).json({ message: 'A bank with this name already exists' })
    return
  }

  const bank: BankRow = { id: nextId(), name: name.trim(), bic_code: parsedCode.value, created_at: new Date() }
  await db('banks').insert(bank)
  res.status(201).json(toBank(bank, []))
})

/** Sets/clears the bank's SWIFT/BIC code. */
router.put('/:id', async (req, res) => {
  const bank = await db<BankRow>('banks').where({ id: req.params.id }).first()
  if (!bank) {
    res.status(404).json({ message: 'Bank not found' })
    return
  }
  const parsedCode = parseBicCode(req.body?.bicCode)
  if (!parsedCode.ok) {
    res.status(400).json({ message: parsedCode.message })
    return
  }
  await db('banks').where({ id: bank.id }).update({ bic_code: parsedCode.value })
  const branches = await db<BankBranchRow>('bank_branches').where({ bank_id: bank.id }).orderBy('name', 'asc')
  res.json(toBank({ ...bank, bic_code: parsedCode.value }, branches))
})

router.post('/:id/branches', async (req, res) => {
  const bank = await db<BankRow>('banks').where({ id: req.params.id }).first()
  if (!bank) {
    res.status(404).json({ message: 'Bank not found' })
    return
  }

  const { name } = req.body ?? {}
  if (typeof name !== 'string' || !name.trim()) {
    res.status(400).json({ message: 'Branch name is required' })
    return
  }

  const existing = await db<BankBranchRow>('bank_branches')
    .where({ bank_id: bank.id })
    .whereRaw('LOWER(??) = ?', ['name', name.trim().toLowerCase()])
    .first()
  if (existing) {
    res.status(409).json({ message: 'This bank already has a branch with that name' })
    return
  }

  const branch: BankBranchRow = {
    id: nextId(),
    bank_id: bank.id,
    name: name.trim(),
    created_at: new Date(),
  }
  await db('bank_branches').insert(branch)
  res.status(201).json({ id: branch.id, name: branch.name })
})

export default router
