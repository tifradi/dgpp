import { Router } from 'express'
import { nextId, roles, type Role } from '../lib/db.js'

const router = Router()

router.get('/', (_req, res) => {
  res.json([...roles].sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
})

router.post('/', (req, res) => {
  const { name, description } = req.body ?? {}
  if (typeof name !== 'string' || !name.trim()) {
    res.status(400).json({ message: 'Name is required' })
    return
  }
  if (roles.some((r) => r.name.toLowerCase() === name.trim().toLowerCase())) {
    res.status(409).json({ message: 'A role with this name already exists' })
    return
  }

  const role: Role = {
    id: nextId(),
    name: name.trim(),
    description: typeof description === 'string' ? description.trim() : '',
    createdAt: new Date().toISOString(),
  }
  roles.push(role)
  res.status(201).json(role)
})

export default router
