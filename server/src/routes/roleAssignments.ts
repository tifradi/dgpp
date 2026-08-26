import { Router } from 'express'
import { nextId, roleAssignments, roles, users, type RoleAssignment } from '../lib/db.js'

const router = Router()

function enrich(assignment: RoleAssignment) {
  return {
    ...assignment,
    userName: users.find((u) => u.id === assignment.userId)?.name ?? 'Unknown user',
    userEmail: users.find((u) => u.id === assignment.userId)?.email ?? '',
    roleName: roles.find((r) => r.id === assignment.roleId)?.name ?? 'Unknown role',
  }
}

router.get('/', (_req, res) => {
  const enriched = [...roleAssignments]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(enrich)
  res.json(enriched)
})

router.post('/', (req, res) => {
  const { userId, roleId } = req.body ?? {}
  if (typeof userId !== 'string' || !userId || typeof roleId !== 'string' || !roleId) {
    res.status(400).json({ message: 'userId and roleId are required' })
    return
  }
  if (!users.some((u) => u.id === userId)) {
    res.status(404).json({ message: 'User not found' })
    return
  }
  if (!roles.some((r) => r.id === roleId)) {
    res.status(404).json({ message: 'Role not found' })
    return
  }
  if (roleAssignments.some((a) => a.userId === userId && a.roleId === roleId)) {
    res.status(409).json({ message: 'This user already has that role' })
    return
  }

  const assignment: RoleAssignment = {
    id: nextId(),
    userId,
    roleId,
    createdAt: new Date().toISOString(),
  }
  roleAssignments.push(assignment)
  res.status(201).json(enrich(assignment))
})

export default router
