import { Router } from 'express'
import { nextId } from '../lib/db.js'
import { hashPassword } from '../lib/auth.js'
import { db } from '../lib/knex.js'

const router = Router()

interface UserRow {
  id: string
  name: string
  email: string
  phone: string | null
  refinery_id: string | null
  refinery_name: string | null
  mineral_market_id: string | null
  mineral_market_name: string | null
  lsm_seller_id: string | null
  lsm_seller_name: string | null
  status: string
  created_at: Date
}

function usersQuery() {
  return db<UserRow>('users as u')
    .leftJoin('refineries as r', 'u.refinery_id', 'r.id')
    .leftJoin('mineral_markets as mm', 'u.mineral_market_id', 'mm.id')
    .leftJoin('sellers as ls', 'u.lsm_seller_id', 'ls.id')
    .select('u.*', 'r.name as refinery_name', 'mm.name as mineral_market_name', 'ls.name as lsm_seller_name')
}

function toUser(row: UserRow) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone ?? '',
    refineryId: row.refinery_id,
    refineryName: row.refinery_name,
    mineralMarketId: row.mineral_market_id,
    mineralMarketName: row.mineral_market_name,
    lsmSellerId: row.lsm_seller_id,
    lsmSellerName: row.lsm_seller_name,
    status: row.status,
    createdAt: row.created_at,
  }
}

router.get('/', async (_req, res) => {
  const users = await usersQuery().orderBy('u.created_at', 'desc')
  res.json(users.map(toUser))
})

router.post('/', async (req, res) => {
  const { name, email, phone, password, refineryId, mineralMarketId, lsmSellerId } = req.body ?? {}
  if (typeof name !== 'string' || !name.trim() || typeof email !== 'string' || !email.trim()) {
    res.status(400).json({ message: 'Name and email are required' })
    return
  }
  if (typeof password !== 'string' || password.length < 6) {
    res.status(400).json({ message: 'Password must be at least 6 characters' })
    return
  }

  const existing = await db('users').whereRaw('LOWER(??) = ?', ['email', email.trim().toLowerCase()]).first()
  if (existing) {
    res.status(409).json({ message: 'A user with this email already exists' })
    return
  }

  const hasRefinery = typeof refineryId === 'string' && refineryId.trim().length > 0
  if (hasRefinery) {
    const refinery = await db('refineries').where({ id: refineryId }).first()
    if (!refinery) {
      res.status(400).json({ message: 'Selected refinery does not exist' })
      return
    }
  }
  const hasMarket = typeof mineralMarketId === 'string' && mineralMarketId.trim().length > 0
  if (hasMarket) {
    const market = await db('mineral_markets').where({ id: mineralMarketId }).first()
    if (!market) {
      res.status(400).json({ message: 'Selected mineral market does not exist' })
      return
    }
  }
  const hasLsmSeller = typeof lsmSellerId === 'string' && lsmSellerId.trim().length > 0
  if (hasLsmSeller) {
    const lsmSeller = await db('sellers').where({ id: lsmSellerId, seller_type: 'LSM' }).first()
    if (!lsmSeller) {
      res.status(400).json({ message: 'Selected LSM seller does not exist' })
      return
    }
  }

  const passwordHash = await hashPassword(password)
  const id = nextId()
  await db('users').insert({
    id,
    name: name.trim(),
    email: email.trim(),
    phone: typeof phone === 'string' && phone.trim() ? phone.trim() : null,
    refinery_id: hasRefinery ? refineryId : null,
    mineral_market_id: hasMarket ? mineralMarketId : null,
    lsm_seller_id: hasLsmSeller ? lsmSellerId : null,
    password_hash: passwordHash,
    status: 'active',
    created_at: new Date(),
  })

  const row = await usersQuery().where('u.id', id).first()
  res.status(201).json(toUser(row as UserRow))
})

router.put('/:id', async (req, res) => {
  const existing = await db('users').where({ id: req.params.id }).first()
  if (!existing) {
    res.status(404).json({ message: 'User not found' })
    return
  }

  const { name, email, phone, refineryId, mineralMarketId, lsmSellerId } = req.body ?? {}
  if (typeof name !== 'string' || !name.trim() || typeof email !== 'string' || !email.trim()) {
    res.status(400).json({ message: 'Name and email are required' })
    return
  }

  const duplicate = await db('users')
    .whereRaw('LOWER(??) = ?', ['email', email.trim().toLowerCase()])
    .whereNot({ id: req.params.id })
    .first()
  if (duplicate) {
    res.status(409).json({ message: 'A user with this email already exists' })
    return
  }

  const hasRefinery = typeof refineryId === 'string' && refineryId.trim().length > 0
  if (hasRefinery) {
    const refinery = await db('refineries').where({ id: refineryId }).first()
    if (!refinery) {
      res.status(400).json({ message: 'Selected refinery does not exist' })
      return
    }
  }
  const hasMarket = typeof mineralMarketId === 'string' && mineralMarketId.trim().length > 0
  if (hasMarket) {
    const market = await db('mineral_markets').where({ id: mineralMarketId }).first()
    if (!market) {
      res.status(400).json({ message: 'Selected mineral market does not exist' })
      return
    }
  }
  const hasLsmSeller = typeof lsmSellerId === 'string' && lsmSellerId.trim().length > 0
  if (hasLsmSeller) {
    const lsmSeller = await db('sellers').where({ id: lsmSellerId, seller_type: 'LSM' }).first()
    if (!lsmSeller) {
      res.status(400).json({ message: 'Selected LSM seller does not exist' })
      return
    }
  }

  await db('users')
    .where({ id: req.params.id })
    .update({
      name: name.trim(),
      email: email.trim(),
      phone: typeof phone === 'string' && phone.trim() ? phone.trim() : null,
      refinery_id: hasRefinery ? refineryId : null,
      mineral_market_id: hasMarket ? mineralMarketId : null,
      lsm_seller_id: hasLsmSeller ? lsmSellerId : null,
    })

  const row = await usersQuery().where('u.id', req.params.id).first()
  res.json(toUser(row as UserRow))
})

router.post('/:id/reset-password', async (req, res) => {
  const existing = await db('users').where({ id: req.params.id }).first()
  if (!existing) {
    res.status(404).json({ message: 'User not found' })
    return
  }
  const { password } = req.body ?? {}
  if (typeof password !== 'string' || password.length < 6) {
    res.status(400).json({ message: 'Password must be at least 6 characters' })
    return
  }
  const passwordHash = await hashPassword(password)
  await db('users').where({ id: req.params.id }).update({ password_hash: passwordHash })
  res.json({ ok: true })
})

/** Idempotent soft delete - disabled users can no longer authenticate. */
router.delete('/:id', async (req, res) => {
  const existing = await db('users').where({ id: req.params.id }).first()
  if (!existing) {
    res.status(404).json({ message: 'User not found' })
    return
  }
  await db('users').where({ id: req.params.id }).update({ status: 'disabled' })
  const row = await usersQuery().where('u.id', req.params.id).first()
  res.json(toUser(row as UserRow))
})

router.post('/:id/activate', async (req, res) => {
  const existing = await db('users').where({ id: req.params.id }).first()
  if (!existing) {
    res.status(404).json({ message: 'User not found' })
    return
  }
  await db('users').where({ id: req.params.id }).update({ status: 'active' })
  const row = await usersQuery().where('u.id', req.params.id).first()
  res.json(toUser(row as UserRow))
})

export default router
