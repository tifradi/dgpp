import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { PageHeader } from '../../components/ui/PageHeader'
import { SearchInput } from '../../components/ui/SearchInput'
import {
  createRoleAssignment,
  deleteRoleAssignment,
  getRoleAssignments,
  getRoles,
  getUsers,
  type AppUser,
  type Role,
  type RoleAssignment,
} from '../../lib/api'
import { matchesSearch } from '../../lib/search'

export function AdminRoleAssignments() {
  const [assignments, setAssignments] = useState<RoleAssignment[]>([])
  const [users, setUsers] = useState<AppUser[]>([])
  const [roles, setRoles] = useState<Role[]>([])
  const [userId, setUserId] = useState('')
  const [roleId, setRoleId] = useState('')
  const [search, setSearch] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [revokingId, setRevokingId] = useState<string | null>(null)

  const filteredAssignments = useMemo(
    () => assignments.filter((a) => matchesSearch(search, a.userName, a.userEmail, a.roleName)),
    [assignments, search],
  )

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

  async function handleRevoke(id: string) {
    setRevokingId(id)
    setError(null)
    try {
      await deleteRoleAssignment(id)
      setAssignments((prev) => prev.filter((a) => a.id !== id))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to revoke role')
    } finally {
      setRevokingId(null)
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

      <div className="mb-4">
        <SearchInput value={search} onChange={setSearch} placeholder="Search by user, email, or role…" />
      </div>

      <div className="overflow-x-auto rounded-md border border-border bg-surface shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-navy-900 text-white">
            <tr>
              <th className="px-4 py-3 font-medium">User</th>
              <th className="px-4 py-3 font-medium">Role</th>
              <th className="px-4 py-3 font-medium">Assigned</th>
              <th className="px-4 py-3 font-medium" />
            </tr>
          </thead>
          <tbody>
            {filteredAssignments.map((a, i) => (
              <tr key={a.id} className={i % 2 === 0 ? 'bg-surface' : 'bg-surface-alt'}>
                <td className="px-4 py-3">
                  <p className="font-semibold text-navy-900">{a.userName}</p>
                  <p className="text-xs text-ink-muted">{a.userEmail}</p>
                </td>
                <td className="px-4 py-3 text-ink-muted">{a.roleName}</td>
                <td className="px-4 py-3 text-ink-muted">
                  {new Date(a.createdAt).toLocaleDateString()}
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleRevoke(a.id)}
                    disabled={revokingId === a.id}
                    className="font-semibold text-navy-700 hover:text-gold-600"
                  >
                    {revokingId === a.id ? 'Revoking…' : 'Revoke'}
                  </button>
                </td>
              </tr>
            ))}
            {filteredAssignments.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-ink-muted">
                  {assignments.length === 0 ? 'No role assignments yet.' : 'No assignments match your search.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  )
}
