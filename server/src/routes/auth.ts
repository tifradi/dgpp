import { Router } from 'express'
import { authenticateCredentials, signToken } from '../lib/auth.js'
import { requireAuth } from '../middleware/requireAuth.js'
import { sendEmailOtp, sendSmsOtp } from '../lib/notify.js'
import {
  createOtpSession,
  maskEmail,
  maskPhone,
  refreshOtpSession,
  verifyOtpSession,
} from '../lib/otp.js'

const router = Router()

router.post('/login', async (req, res) => {
  const { email, password } = req.body ?? {}

  if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
    res.status(400).json({ message: 'Email and password are required' })
    return
  }

  const user = await authenticateCredentials(email, password)
  if (!user) {
    res.status(401).json({ message: 'Invalid email or password' })
    return
  }

  const { sessionId, code } = createOtpSession(user)
  await Promise.all([sendEmailOtp(user.email, code), sendSmsOtp(user.phone, code)])

  res.json({
    sessionId,
    maskedEmail: maskEmail(user.email),
    maskedPhone: maskPhone(user.phone),
  })
})

router.post('/resend-otp', async (req, res) => {
  const { sessionId } = req.body ?? {}
  if (typeof sessionId !== 'string' || !sessionId) {
    res.status(400).json({ message: 'sessionId is required' })
    return
  }

  const refreshed = refreshOtpSession(sessionId)
  if (!refreshed) {
    res.status(404).json({ message: 'Session not found or expired. Please sign in again.' })
    return
  }

  await Promise.all([
    sendEmailOtp(refreshed.user.email, refreshed.code),
    sendSmsOtp(refreshed.user.phone, refreshed.code),
  ])

  res.json({ ok: true })
})

router.post('/verify-otp', async (req, res) => {
  const { sessionId, code } = req.body ?? {}
  if (typeof sessionId !== 'string' || typeof code !== 'string' || !sessionId || !code) {
    res.status(400).json({ message: 'sessionId and code are required' })
    return
  }

  const result = verifyOtpSession(sessionId, code)
  if (!result.ok) {
    const messages: Record<typeof result.reason, string> = {
      not_found: 'Session not found or expired. Please sign in again.',
      expired: 'This code has expired. Please request a new one.',
      too_many_attempts: 'Too many incorrect attempts. Please sign in again.',
      invalid_code: 'Incorrect code. Please try again.',
    }
    res.status(401).json({ message: messages[result.reason] })
    return
  }

  res.json({ token: signToken(result.user), user: result.user })
})

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user })
})

export default router
