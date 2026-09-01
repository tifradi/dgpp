import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { PageHeader } from '../../components/ui/PageHeader'
import { SearchInput } from '../../components/ui/SearchInput'
import {
  activateUser,
  createUser,
  deactivateUser,
  getMineralMarkets,
  getRefineries,
  getSellers,
  getUsers,
  resetUserPassword,
  updateUser,
  type AppUser,
  type MineralMarket,
  type Refinery,
  type Seller,
} from '../../lib/api'
import { matchesSearch } from '../../lib/search'

const inputClass =
  'mt-1 w-full rounded-md border border-border bg-surface-alt px-3 py-2 text-sm outline-none focus:border-navy-700'
const labelClass = 'text-sm font-medium text-ink'

function UserRow({
  user,
  refineries,
  mineralMarkets,
  lsmSellers,
  onChanged,
}: {
  user: AppUser
  refineries: Refinery[]
  mineralMarkets: MineralMarket[]
  lsmSellers: Seller[]
  onChanged: (updated: AppUser) => void
}) {
  const [resetting, setResetting] = useState(false)
  const [newPassword, setNewPassword] = useState('')
  const [editing, setEditing] = useState(false)
  const [editName, setEditName] = useState(user.name)
  const [editEmail, setEditEmail] = useState(user.email)
  const [editPhone, setEditPhone] = useState(user.phone)
  const [editRefineryId, setEditRefineryId] = useState(user.refineryId ?? '')
  const [editMineralMarketId, setEditMineralMarketId] = useState(user.mineralMarketId ?? '')
  const [editLsmSellerId, setEditLsmSellerId] = useState(user.lsmSellerId ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function toggleStatus() {
    setBusy(true)
    setError(null)
    try {
      const updated = user.status === 'active' ? await deactivateUser(user.id) : await activateUser(user.id)
      onChanged(updated)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update status')
    } finally {
      setBusy(false)
    }
  }

  async function handleResetPassword(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await resetUserPassword(user.id, newPassword)
      setNewPassword('')
      setResetting(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reset password')
    } finally {
      setBusy(false)
    }
  }

  function openEdit() {
    setEditName(user.name)
    setEditEmail(user.email)
    setEditPhone(user.phone)
    setEditRefineryId(user.refineryId ?? '')
    setEditMineralMarketId(user.mineralMarketId ?? '')
    setEditLsmSellerId(user.lsmSellerId ?? '')
    setError(null)
    setEditing(true)
  }

  async function handleEditSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const updated = await updateUser(user.id, {
        name: editName,
        email: editEmail,
        phone: editPhone,
        refineryId: editRefineryId || undefined,
        mineralMarketId: editMineralMarketId || undefined,
        lsmSellerId: editLsmSellerId || undefined,
      })
      onChanged(updated)
      setEditing(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update user')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <tr className="bg-surface odd:bg-surface-alt">
        <td className="px-4 py-3 font-semibold text-navy-900">{user.name}</td>
        <td className="px-4 py-3 text-ink-muted">{user.email}</td>
        <td className="px-4 py-3 text-ink-muted">{user.phone || '—'}</td>
        <td className="px-4 py-3 text-ink-muted">{user.refineryName ?? '—'}</td>
        <td className="px-4 py-3 text-ink-muted">{user.mineralMarketName ?? '—'}</td>
        <td className="px-4 py-3 text-ink-muted">{user.lsmSellerName ?? '—'}</td>
        <td className="px-4 py-3">
          <span
            className={`rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${
              user.status === 'active' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
            }`}
          >
            {user.status}
          </span>
        </td>
        <td className="px-4 py-3 text-ink-muted">{new Date(user.createdAt).toLocaleDateString()}</td>
        <td className="px-4 py-3 text-right">
          <div className="flex justify-end gap-3">
            <button type="button" onClick={openEdit} className="font-semibold text-navy-700 hover:text-gold-600">
              Edit
            </button>
            <button
              type="button"
              onClick={() => setResetting((v) => !v)}
              className="font-semibold text-navy-700 hover:text-gold-600"
            >
              Reset password
            </button>
            <button
              type="button"
              onClick={toggleStatus}
              disabled={busy}
              className="font-semibold text-navy-700 hover:text-gold-600"
            >
              {user.status === 'active' ? 'Deactivate' : 'Activate'}
            </button>
          </div>
        </td>
      </tr>
      <Modal open={editing} onClose={() => setEditing(false)} title={`Edit ${user.name}`}>
        <form onSubmit={handleEditSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className={labelClass}>Full name</label>
            <input value={editName} onChange={(e) => setEditName(e.target.value)} required className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Email</label>
            <input
              type="email"
              value={editEmail}
              onChange={(e) => setEditEmail(e.target.value)}
              required
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Phone</label>
            <input value={editPhone} onChange={(e) => setEditPhone(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Refinery</label>
            <select value={editRefineryId} onChange={(e) => setEditRefineryId(e.target.value)} className={inputClass}>
              <option value="">None</option>
              {refineries.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass}>Mineral market</label>
            <select
              value={editMineralMarketId}
              onChange={(e) => setEditMineralMarketId(e.target.value)}
              className={inputClass}
            >
              <option value="">None</option>
              {mineralMarkets.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass}>LSM seller</label>
            <select value={editLsmSellerId} onChange={(e) => setEditLsmSellerId(e.target.value)} className={inputClass}>
              <option value="">None</option>
              {lsmSellers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex gap-3 sm:col-span-2">
            <Button type="submit" disabled={busy}>
              {busy ? 'Saving…' : 'Save changes'}
            </Button>
            <button type="button" onClick={() => setEditing(false)} className="text-sm font-semibold text-ink-muted">
              Cancel
            </button>
          </div>
          {error && <p className="text-sm font-medium text-red-600 sm:col-span-2">{error}</p>}
        </form>
      </Modal>
      {resetting && (
        <tr className="bg-surface-alt">
          <td colSpan={8} className="px-4 py-3">
            <form onSubmit={handleResetPassword} className="flex items-end gap-3">
              <div className="flex-1 max-w-xs">
                <label className="text-sm font-medium text-ink">New password for {user.name}</label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  minLength={6}
                  required
                  className={inputClass}
                />
              </div>
              <Button type="submit" disabled={busy}>
                {busy ? 'Saving…' : 'Save'}
              </Button>
              {error && <p className="text-sm font-medium text-red-600">{error}</p>}
            </form>
          </td>
        </tr>
      )}
    </>
  )
}

export function AdminUsers() {
  const [users, setUsers] = useState<AppUser[]>([])
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [refineryId, setRefineryId] = useState('')
  const [mineralMarketId, setMineralMarketId] = useState('')
  const [lsmSellerId, setLsmSellerId] = useState('')
  const [refineries, setRefineries] = useState<Refinery[]>([])
  const [mineralMarkets, setMineralMarkets] = useState<MineralMarket[]>([])
  const [lsmSellers, setLsmSellers] = useState<Seller[]>([])
  const [search, setSearch] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const filteredUsers = useMemo(
    () =>
      users.filter((u) =>
        matchesSearch(
          search,
          u.name,
          u.email,
          u.phone,
          u.refineryName,
          u.mineralMarketName,
          u.lsmSellerName,
          u.status,
        ),
      ),
    [users, search],
  )

  function load() {
    getUsers()
      .then(setUsers)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load users'))
  }

  useEffect(load, [])
  useEffect(() => {
    getRefineries()
      .then(setRefineries)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load refineries'))
    getMineralMarkets()
      .then((all) => setMineralMarkets(all.filter((m) => m.status === 'active')))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load mineral markets'))
    getSellers()
      .then((all) => setLsmSellers(all.filter((s) => s.sellerType === 'LSM' && s.status === 'active')))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load LSM sellers'))
  }, [])

  function handleUserChanged(updated: AppUser) {
    setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)))
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      const user = await createUser(
        name,
        email,
        phone,
        password,
        refineryId || undefined,
        mineralMarketId || undefined,
        lsmSellerId || undefined,
      )
      setUsers((prev) => [user, ...prev])
      setName('')
      setEmail('')
      setPhone('')
      setPassword('')
      setRefineryId('')
      setMineralMarketId('')
      setLsmSellerId('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create user')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <PageHeader title="Users" description="Manage the people who can access this system." />

      <form
        onSubmit={handleSubmit}
        className="mb-6 grid grid-cols-1 gap-3 rounded-md border border-border bg-surface p-4 sm:grid-cols-2 lg:grid-cols-5 lg:items-end"
      >
        <div>
          <label htmlFor="name" className="text-sm font-medium text-ink">
            Full name
          </label>
          <input id="name" value={name} onChange={(e) => setName(e.target.value)} required className={inputClass} />
        </div>
        <div>
          <label htmlFor="email" className="text-sm font-medium text-ink">
            Email
          </label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="phone" className="text-sm font-medium text-ink">
            Phone
          </label>
          <input id="phone" value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label htmlFor="password" className="text-sm font-medium text-ink">
            Password
          </label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={6}
            required
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="refineryId" className="text-sm font-medium text-ink">
            Refinery (optional)
          </label>
          <select id="refineryId" value={refineryId} onChange={(e) => setRefineryId(e.target.value)} className={inputClass}>
            <option value="">None</option>
            {refineries.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="mineralMarketId" className="text-sm font-medium text-ink">
            Mineral market (optional)
          </label>
          <select
            id="mineralMarketId"
            value={mineralMarketId}
            onChange={(e) => setMineralMarketId(e.target.value)}
            className={inputClass}
          >
            <option value="">None</option>
            {mineralMarkets.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="lsmSellerId" className="text-sm font-medium text-ink">
            LSM seller (optional)
          </label>
          <select id="lsmSellerId" value={lsmSellerId} onChange={(e) => setLsmSellerId(e.target.value)} className={inputClass}>
            <option value="">None</option>
            {lsmSellers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
        <Button type="submit" disabled={submitting}>
          {submitting ? 'Adding…' : 'Add user'}
        </Button>
      </form>

      {error && <p className="mb-4 text-sm font-medium text-red-600">{error}</p>}

      <div className="mb-4">
        <SearchInput value={search} onChange={setSearch} placeholder="Search by name, email, phone, or location…" />
      </div>

      <div className="overflow-x-auto rounded-md border border-border bg-surface shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-navy-900 text-white">
            <tr>
              <th className="px-4 py-3 font-medium">Name</th>
              <th className="px-4 py-3 font-medium">Email</th>
              <th className="px-4 py-3 font-medium">Phone</th>
              <th className="px-4 py-3 font-medium">Refinery</th>
              <th className="px-4 py-3 font-medium">Mineral market</th>
              <th className="px-4 py-3 font-medium">LSM seller</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Created</th>
              <th className="px-4 py-3 font-medium" />
            </tr>
          </thead>
          <tbody>
            {filteredUsers.map((u) => (
              <UserRow
                key={u.id}
                user={u}
                refineries={refineries}
                mineralMarkets={mineralMarkets}
                lsmSellers={lsmSellers}
                onChanged={handleUserChanged}
              />
            ))}
            {filteredUsers.length === 0 && (
              <tr>
                <td colSpan={9} className="px-4 py-6 text-center text-ink-muted">
                  {users.length === 0 ? 'No users yet.' : 'No users match your search.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  )
}
