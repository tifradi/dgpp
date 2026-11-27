import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { db } from './knex.js'

const JWT_SECRET = process.env.JWT_SECRET ?? 'dev-secret-change-me'
const TOKEN_TTL = '8h'

export interface AuthUser {
  id: string
  email: string
  displayName: string
  phone: string
  roles: string[]
  refineryId: string | null
  mineralMarketId: string | null
  lsmSellerId: string | null
}

export function signToken(user: AuthUser): string {
  return jwt.sign(user, JWT_SECRET, { expiresIn: TOKEN_TTL })
}

export function verifyToken(token: string): AuthUser | null {
  try {
    return jwt.verify(token, JWT_SECRET) as AuthUser
  } catch {
    return null
  }
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10)
}

/**
 * Looks up the user by email, verifies the password against its bcrypt
 * hash, and resolves their role names. Roles are baked into the JWT at
 * login time (not re-checked per request), so a role change takes effect
 * on the user's next login rather than immediately.
 */
export async function authenticateCredentials(
  email: string,
  password: string,
): Promise<AuthUser | null> {
  const user = await db('users').whereRaw('LOWER(??) = ?', ['email', email.toLowerCase()]).first()
  if (!user || user.status !== 'active') {
    return null
  }

  const valid = await bcrypt.compare(password, user.password_hash)
  if (!valid) {
    return null
  }

  const roleRows = await db('role_assignments as ra')
    .join('roles as r', 'ra.role_id', 'r.id')
    .where('ra.user_id', user.id)
    .select('r.name')
  const roles = roleRows.map((r) => r.name as string)

  return {
    id: user.id,
    email: user.email,
    displayName: user.name || user.email.split('@')[0],
    phone: user.phone ?? '',
    roles,
    refineryId: user.refinery_id ?? null,
    mineralMarketId: user.mineral_market_id ?? null,
    lsmSellerId: user.lsm_seller_id ?? null,
  }
}
