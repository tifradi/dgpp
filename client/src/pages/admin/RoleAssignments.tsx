import { useEffect, useState, type FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { PageHeader } from '../../components/ui/PageHeader'
import {
  createRoleAssignment,
  getRoleAssignments,
  getRoles,
  getUsers,
  type AppUser,
  type Role,
  type RoleAssignment,
} from '../../lib/api'

export function AdminRoleAssignments() {
  const [assignments, setAssignments] = useState<RoleAssignment[]>([])
  const [users, setUsers] = useState<AppUser[]>([])
  const [roles, setRoles] = useState<Role[]>([])
  const [userId, setUserId] = useState('')
  const [roleId, setRoleId] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  function load() {
    getRoleAssignments()
      .then(setAssignments)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load assignments'))
    getUsers().then(setUsers).catch(() => {})
    getRoles().then(setRoles).catch(() => {})
  }

  useEffect(load, [])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!userId || !roleId) return
    setError(null)
    setSubmitting(true)
    try {
      const assignment = await createRoleAssignment(userId, roleId)
      setAssignments((prev) => [assignment, ...prev])
      setUserId('')
      setRoleId('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to assign role')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <PageHeader title="Role Assignment" description="Assign roles to users." />

      <form
        onSubmit={handleSubmit}
        className="mb-6 flex flex-col gap-3 rounded-md border border-border bg-surface p-4 sm:flex-row sm:items-end"
      >
        <div className="flex-1">
          <label htmlFor="assign-user" className="text-sm font-medium text-ink">
            User
          </label>
          <select
            id="assign-user"
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            required
            className="mt-1 w-full rounded-md border border-border bg-surface-alt px-3 py-2 text-sm outline-none focus:border-navy-700"
          >
            <option value="" disabled>
              Select a user
            </option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} ({u.email})
              </option>
            ))}
          </select>
        </div>
        <div className="flex-1">
          <label htmlFor="assign-role" className="text-sm font-medium text-ink">
            Role
          </label>
          <select
            id="assign-role"
            value={roleId}
            onChange={(e) => setRoleId(e.target.value)}
            required
            className="mt-1 w-full rounded-md border border-border bg-surface-alt px-3 py-2 text-sm outline-none focus:border-navy-700"
          >
            <option value="" disabled>
              Select a role
            </option>
            {roles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </div>
        <Button type="submit" disabled={submitting}>
          {submitting ? 'Assigning…' : 'Assign role'}
        </Button>
      </form>

      {error && <p className="mb-4 text-sm font-medium text-red-600">{error}</p>}

      <div className="overflow-x-auto rounded-md border border-border bg-surface shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-navy-900 text-white">
            <tr>
              <th className="px-4 py-3 font-medium">User</th>
              <th className="px-4 py-3 font-medium">Role</th>
              <th className="px-4 py-3 font-medium">Assigned</th>
            </tr>
          </thead>
          <tbody>
            {assignments.map((a, i) => (
              <tr key={a.id} className={i % 2 === 0 ? 'bg-surface' : 'bg-surface-alt'}>
                <td className="px-4 py-3">
                  <p className="font-semibold text-navy-900">{a.userName}</p>
                  <p className="text-xs text-ink-muted">{a.userEmail}</p>
                </td>
                <td className="px-4 py-3 text-ink-muted">{a.roleName}</td>
                <td className="px-4 py-3 text-ink-muted">
                  {new Date(a.createdAt).toLocaleDateString()}
                </td>
              </tr>
            ))}
            {assignments.length === 0 && (
              <tr>
                <td colSpan={3} className="px-4 py-6 text-center text-ink-muted">
                  No role assignments yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  )
}
