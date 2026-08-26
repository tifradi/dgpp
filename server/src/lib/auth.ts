import jwt from 'jsonwebtoken'

const JWT_SECRET = process.env.JWT_SECRET ?? 'dev-secret-change-me'
const TOKEN_TTL = '8h'

export interface AuthUser {
  email: string
  displayName: string
  phone: string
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

/**
 * Demo credential check, driven by env vars so this template runs without
 * a real user store. Swap the body for a lookup against your users table
 * (with hashed passwords, e.g. bcrypt) when wiring this up for production -
 * the signature (email, password) -> AuthUser | null stays the same, so
 * nothing else in the app needs to change.
 */
export async function authenticateCredentials(
  email: string,
  password: string,
): Promise<AuthUser | null> {
  const demoEmail = process.env.DEMO_EMAIL ?? 'admin@gmail.com'
  const demoPassword = process.env.DEMO_PASSWORD ?? 'admin@123'
  const demoPhone = process.env.DEMO_PHONE ?? '+255700000000'

  if (email.toLowerCase() === demoEmail.toLowerCase() && password === demoPassword) {
    return { email, displayName: email.split('@')[0], phone: demoPhone }
  }
  return null
}
