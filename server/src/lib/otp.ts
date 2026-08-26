import crypto from 'node:crypto'
import type { AuthUser } from './auth.js'

interface OtpSession {
  user: AuthUser
  code: string
  expiresAt: number
  attempts: number
}

const OTP_TTL_MS = 5 * 60 * 1000
const MAX_ATTEMPTS = 5

const sessions = new Map<string, OtpSession>()

// TODO: hardcoded for development so the flow is testable without real
// email/SMS delivery - switch back to a random code before production.
function generateCode(): string {
  return '000000'
}

export function createOtpSession(user: AuthUser): { sessionId: string; code: string } {
  const sessionId = crypto.randomUUID()
  const code = generateCode()
  sessions.set(sessionId, { user, code, expiresAt: Date.now() + OTP_TTL_MS, attempts: 0 })
  return { sessionId, code }
}

export type VerifyOtpResult =
  | { ok: true; user: AuthUser }
  | { ok: false; reason: 'not_found' | 'expired' | 'too_many_attempts' | 'invalid_code' }

export function verifyOtpSession(sessionId: string, code: string): VerifyOtpResult {
  const session = sessions.get(sessionId)
  if (!session) return { ok: false, reason: 'not_found' }

  if (Date.now() > session.expiresAt) {
    sessions.delete(sessionId)
    return { ok: false, reason: 'expired' }
  }

  if (session.attempts >= MAX_ATTEMPTS) {
    sessions.delete(sessionId)
    return { ok: false, reason: 'too_many_attempts' }
  }

  if (session.code !== code) {
    session.attempts += 1
    return { ok: false, reason: 'invalid_code' }
  }

  sessions.delete(sessionId)
  return { ok: true, user: session.user }
}

/** Re-issues a fresh code for an existing session (for "resend code"). */
export function refreshOtpSession(sessionId: string): { code: string; user: AuthUser } | null {
  const session = sessions.get(sessionId)
  if (!session) return null
  session.code = generateCode()
  session.expiresAt = Date.now() + OTP_TTL_MS
  session.attempts = 0
  return { code: session.code, user: session.user }
}

export function maskEmail(email: string): string {
  const [name, domain] = email.split('@')
  if (!domain) return email
  const visible = name.slice(0, 2)
  return `${visible}${'*'.repeat(Math.max(name.length - 2, 1))}@${domain}`
}

export function maskPhone(phone: string): string {
  return phone.length <= 4 ? phone : `${'*'.repeat(phone.length - 4)}${phone.slice(-4)}`
}
