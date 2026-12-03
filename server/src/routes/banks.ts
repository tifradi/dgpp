import { Router } from 'express'
import { nextId } from '../lib/db.js'
import { db } from '../lib/knex.js'

const router = Router()

interface BankRow {
  id: string
  name: string
  // iCBS BEN_BANK code (6 chars) - optional until the bank is paid via iCBS.
  code: string | null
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
    code: row.code,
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

function parseBankCode(code: unknown): { ok: true; value: string | null } | { ok: false; message: string } {
  if (code === undefined || code === null || (typeof code === 'string' && !code.trim())) return { ok: true, value: null }
  if (typeof code !== 'string') return { ok: false, message: 'Bank code must be text' }
  const value = code.trim().toUpperCase()
  if (value.length > 6) return { ok: false, message: 'Bank code can be at most 6 characters (iCBS BEN_BANK)' }
  return { ok: true, value }
}

router.post('/', async (req, res) => {
  const { name, code } = req.body ?? {}
  if (typeof name !== 'string' || !name.trim()) {
    res.status(400).json({ message: 'Bank name is required' })
    return
  }
  const parsedCode = parseBankCode(code)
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

  const bank: BankRow = { id: nextId(), name: name.trim(), code: parsedCode.value, created_at: new Date() }
  await db('banks').insert(bank)
  res.status(201).json(toBank(bank, []))
})

/** Sets/clears the bank's iCBS code. */
router.put('/:id', async (req, res) => {
  const bank = await db<BankRow>('banks').where({ id: req.params.id }).first()
  if (!bank) {
    res.status(404).json({ message: 'Bank not found' })
    return
  }
  const parsedCode = parseBankCode(req.body?.code)
  if (!parsedCode.ok) {
    res.status(400).json({ message: parsedCode.message })
    return
  }
  await db('banks').where({ id: bank.id }).update({ code: parsedCode.value })
  const branches = await db<BankBranchRow>('bank_branches').where({ bank_id: bank.id }).orderBy('name', 'asc')
  res.json(toBank({ ...bank, code: parsedCode.value }, branches))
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
