import { Router } from 'express'
import { nextId, users, type User } from '../lib/db.js'

const router = Router()

router.get('/', (_req, res) => {
  res.json([...users].sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
})

router.post('/', (req, res) => {
  const { name, email } = req.body ?? {}
  if (typeof name !== 'string' || !name.trim() || typeof email !== 'string' || !email.trim()) {
    res.status(400).json({ message: 'Name and email are required' })
    return
  }
  if (users.some((u) => u.email.toLowerCase() === email.toLowerCase())) {
    res.status(409).json({ message: 'A user with this email already exists' })
    return
  }

  const user: User = {
    id: nextId(),
    name: name.trim(),
    email: email.trim(),
    status: 'active',
    createdAt: new Date().toISOString(),
  }
  users.push(user)
  res.status(201).json(user)
})

export default router
