import { Router } from 'express'
import { nextId } from '../lib/db.js'
import { db } from '../lib/knex.js'

const router = Router()

interface RoleAssignmentRow {
  id: string
  user_id: string
  role_id: string
  user_name: string
  user_email: string
  role_name: string
  created_at: Date
}

function toRoleAssignment(row: RoleAssignmentRow) {
  return {
    id: row.id,
    userId: row.user_id,
    roleId: row.role_id,
    userName: row.user_name,
    userEmail: row.user_email,
    roleName: row.role_name,
    createdAt: row.created_at,
  }
}

function assignmentsQuery() {
  return db<RoleAssignmentRow>('role_assignments as ra')
    .join('users as u', 'ra.user_id', 'u.id')
    .join('roles as r', 'ra.role_id', 'r.id')
    .select(
      'ra.id',
      'ra.user_id',
      'ra.role_id',
      'ra.created_at',
      'u.name as user_name',
      'u.email as user_email',
      'r.name as role_name',
    )
}

router.get('/', async (_req, res) => {
  const assignments = await assignmentsQuery().orderBy('ra.created_at', 'desc')
  res.json(assignments.map(toRoleAssignment))
})

router.post('/', async (req, res) => {
  const { userId, roleId } = req.body ?? {}
  if (typeof userId !== 'string' || !userId || typeof roleId !== 'string' || !roleId) {
    res.status(400).json({ message: 'userId and roleId are required' })
    return
  }
  if (!(await db('users').where({ id: userId }).first())) {
    res.status(404).json({ message: 'User not found' })
    return
  }
  if (!(await db('roles').where({ id: roleId }).first())) {
    res.status(404).json({ message: 'Role not found' })
    return
  }
  if (await db('role_assignments').where({ user_id: userId, role_id: roleId }).first()) {
    res.status(409).json({ message: 'This user already has that role' })
    return
  }

  const id = nextId()
  await db('role_assignments').insert({ id, user_id: userId, role_id: roleId, created_at: new Date() })

  const row = await assignmentsQuery().where('ra.id', id).first()
  res.status(201).json(toRoleAssignment(row as RoleAssignmentRow))
})

/** Revokes a role assignment. */
router.delete('/:id', async (req, res) => {
  const existing = await db('role_assignments').where({ id: req.params.id }).first()
  if (!existing) {
    res.status(404).json({ message: 'Role assignment not found' })
    return
  }
  await db('role_assignments').where({ id: req.params.id }).delete()
  res.json({ ok: true })
})

export default router
