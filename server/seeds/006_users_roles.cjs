const crypto = require('node:crypto')
const bcrypt = require('bcryptjs')

// The original three (previously seeded in-memory in src/lib/db.ts) plus
// the five needed for the maker-checker-approver payment chain (per the
// BOT DGPP Implementation Guidance): GFO verifies, Verifier1 reviews,
// Verifier2 approves up to 5B TZS, Verifier3 approves 5B-10B TZS, and the
// Deputy Governor EFP approves anything over 10B TZS.
const ROLES = [
  { name: 'Administrator', description: 'Full access - manage users, roles, and all processes.' },
  { name: 'Verification Officer', description: 'Reviews submitted assay results during the verification stage.' },
  { name: 'Payments Officer', description: 'Processes and confirms client payments.' },
  { name: 'GFO', description: 'Government Finance Officer - first verification step on a payment approval chain.' },
  { name: 'Verifier1', description: 'Second verification step on a payment approval chain.' },
  { name: 'Verifier2', description: 'Approves payments up to 5,000,000,000 TZS.' },
  { name: 'Verifier3', description: 'Approves payments from 5,000,000,000 up to 10,000,000,000 TZS.' },
  { name: 'Deputy Governor EFP', description: 'Approves payments over 10,000,000,000 TZS.' },
  { name: 'Refinery Receiving', description: 'Consolidates granted permits into a received lot at their refinery.' },
  { name: 'Refinery Results', description: 'Records melting/sampling/assay results at their refinery.' },
  { name: 'Market Registrar', description: 'Registers gold and grants transport permits at their mineral market.' },
  { name: 'Refinery Registrar', description: 'Registers gold and grants transport permits at their own refinery.' },
  { name: 'LSM Officer', description: 'Records consignments and grants their own transport permits for one LSM seller.' },
  {
    name: 'Mining Commission Officer',
    description: 'Regulator oversight - read access across all markets, refineries, and agreements.',
  },
]

const ADMIN_EMAIL = 'admin@gmail.com'
const ADMIN_PASSWORD = 'admin@123'
const ADMIN_PHONE = '+255700000000'

/**
 * Idempotent and additive-only.
 * @param { import("knex").Knex } knex
 */
exports.seed = async function seed(knex) {
  const roleIdByName = new Map()

  for (const role of ROLES) {
    let row = await knex('roles').whereRaw('LOWER(??) = ?', ['name', role.name.toLowerCase()]).first()
    if (!row) {
      const id = crypto.randomUUID()
      await knex('roles').insert({ id, name: role.name, description: role.description })
      roleIdByName.set(role.name, id)
    } else {
      roleIdByName.set(role.name, row.id)
    }
  }

  let admin = await knex('users').whereRaw('LOWER(??) = ?', ['email', ADMIN_EMAIL]).first()
  if (!admin) {
    const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 10)
    const id = crypto.randomUUID()
    await knex('users').insert({
      id,
      name: 'System Administrator',
      email: ADMIN_EMAIL,
      phone: ADMIN_PHONE,
      password_hash: passwordHash,
      status: 'active',
    })
    admin = { id }
  }

  const adminRoleId = roleIdByName.get('Administrator')
  const existingAssignment = await knex('role_assignments')
    .where({ user_id: admin.id, role_id: adminRoleId })
    .first()
  if (!existingAssignment) {
    await knex('role_assignments').insert({ id: crypto.randomUUID(), user_id: admin.id, role_id: adminRoleId })
  }
}
