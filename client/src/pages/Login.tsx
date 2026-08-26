import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { GoldCoinIcon } from '../components/ui/GoldCoinIcon'
import { useAuth } from '../context/AuthContext'

function MailIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="3.5" y="5.5" width="17" height="13" rx="1.5" />
      <path d="m4.5 6.5 7.5 6 7.5-6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function LockIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="5" y="11" width="14" height="9" rx="1.5" />
      <path d="M8 11V7.5a4 4 0 0 1 8 0V11" strokeLinecap="round" />
    </svg>
  )
}

function ShieldIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M12 3.5 5 6v6c0 4.5 3 7.5 7 8.5 4-1 7-4 7-8.5V6l-7-2.5Z" strokeLinejoin="round" />
    </svg>
  )
}

function BrandPanel() {
  return (
    <div className="flex flex-col items-center justify-center gap-4 bg-gradient-to-br from-gold-500 to-gold-600 p-10 text-white">
      <div className="flex h-24 w-24 items-center justify-center rounded-full bg-white/95 shadow-lg">
        <GoldCoinIcon className="h-14 w-14 text-gold-600" />
      </div>
      <h2 className="text-4xl font-extrabold tracking-widest">DGPP</h2>
      <span className="h-px w-16 bg-white/40" />
      <p className="text-center text-xs font-medium uppercase tracking-widest text-white/90">
        Domestic Gold
        <br />
        Purchase Tool
      </p>
    </div>
  )
}

// TODO: remove pre-filled dev credentials/OTP before going to production.
const DEV_EMAIL = 'admin@gmail.com'
const DEV_PASSWORD = 'admin@123'
const DEV_OTP = '000000'

function CredentialsStep() {
  const [email, setEmail] = useState(DEV_EMAIL)
  const [password, setPassword] = useState(DEV_PASSWORD)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const { requestOtp } = useAuth()

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      await requestOtp(email, password)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex flex-col justify-center gap-6 p-10 md:p-12">
      <div>
        <h1 className="text-3xl font-bold text-ink">Welcome</h1>
        <p className="mt-2 text-sm text-ink-muted">Sign in with your account credentials</p>
      </div>

      <div className="flex items-center gap-3 text-xs font-medium uppercase tracking-wider text-ink-muted">
        <span className="h-px flex-1 bg-border" />
        Enter your credentials
        <span className="h-px flex-1 bg-border" />
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="email" className="text-sm font-medium text-ink">
            Email address
          </label>
          <div className="flex items-center gap-2 rounded-md border border-border bg-surface-alt px-3 focus-within:border-navy-700">
            <span className="text-ink-muted">
              <MailIcon />
            </span>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email address"
              className="w-full bg-transparent py-2.5 text-sm text-ink outline-none placeholder:text-ink-muted/70"
              required
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="password" className="text-sm font-medium text-ink">
            Password
          </label>
          <div className="flex items-center gap-2 rounded-md border border-border bg-surface-alt px-3 focus-within:border-navy-700">
            <span className="text-ink-muted">
              <LockIcon />
            </span>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full bg-transparent py-2.5 text-sm text-ink outline-none placeholder:text-ink-muted/70"
              required
            />
          </div>
        </div>

        {error && (
          <p role="alert" className="text-sm font-medium text-red-600">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="mt-1 inline-flex items-center justify-center gap-2 rounded-md bg-gold-500 px-5 py-3 text-sm font-semibold text-navy-950 transition-colors hover:bg-gold-400 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {submitting ? 'Signing in…' : 'Sign In'}
          {!submitting && <span aria-hidden="true">&rarr;</span>}
        </button>
      </form>

      <p className="text-center text-xs text-ink-muted">
        &copy; {new Date().getFullYear()} Bank of Tanzania &middot; All rights reserved
      </p>
    </div>
  )
}

function OtpStep() {
  const [code, setCode] = useState(DEV_OTP)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [resending, setResending] = useState(false)
  const { challenge, verifyOtp, resendOtp, cancelChallenge } = useAuth()
  const navigate = useNavigate()

  if (!challenge) return null

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      await verifyOtp(code)
      navigate('/', { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleResend() {
    setError(null)
    setInfo(null)
    setResending(true)
    try {
      await resendOtp()
      setInfo('A new code has been sent.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not resend code')
    } finally {
      setResending(false)
    }
  }

  return (
    <div className="flex flex-col justify-center gap-6 p-10 md:p-12">
      <div>
        <h1 className="text-3xl font-bold text-ink">Verify it&apos;s you</h1>
        <p className="mt-2 text-sm text-ink-muted">
          Enter the 6-digit code sent to {challenge.maskedEmail} and {challenge.maskedPhone}
        </p>
      </div>

      <div className="flex items-center gap-3 text-xs font-medium uppercase tracking-wider text-ink-muted">
        <span className="h-px flex-1 bg-border" />
        Enter verification code
        <span className="h-px flex-1 bg-border" />
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="otp" className="text-sm font-medium text-ink">
            Verification code
          </label>
          <div className="flex items-center gap-2 rounded-md border border-border bg-surface-alt px-3 focus-within:border-navy-700">
            <span className="text-ink-muted">
              <ShieldIcon />
            </span>
            <input
              id="otp"
              name="otp"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              placeholder="000000"
              className="w-full bg-transparent py-2.5 text-center text-lg font-semibold tracking-[0.5em] text-ink outline-none placeholder:tracking-normal placeholder:font-normal placeholder:text-ink-muted/70"
              required
            />
          </div>
        </div>

        {error && (
          <p role="alert" className="text-sm font-medium text-red-600">
            {error}
          </p>
        )}
        {info && !error && <p className="text-sm font-medium text-emerald-600">{info}</p>}

        <button
          type="submit"
          disabled={submitting || code.length !== 6}
          className="mt-1 inline-flex items-center justify-center gap-2 rounded-md bg-gold-500 px-5 py-3 text-sm font-semibold text-navy-950 transition-colors hover:bg-gold-400 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {submitting ? 'Verifying…' : 'Verify'}
          {!submitting && <span aria-hidden="true">&rarr;</span>}
        </button>
      </form>

      <div className="flex items-center justify-between text-xs">
        <button
          type="button"
          onClick={cancelChallenge}
          className="font-medium text-ink-muted hover:text-ink"
        >
          &larr; Use a different account
        </button>
        <button
          type="button"
          onClick={handleResend}
          disabled={resending}
          className="font-semibold text-navy-700 hover:text-gold-600 disabled:opacity-60"
        >
          {resending ? 'Sending…' : 'Resend code'}
        </button>
      </div>
    </div>
  )
}

export function Login() {
  const { challenge } = useAuth()

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-neutral-800 p-4">
      <div
        className="pointer-events-none absolute -right-24 -bottom-24 h-96 w-96 rounded-full bg-gold-500 opacity-10 blur-3xl"
        aria-hidden="true"
      />

      <div className="relative grid w-full max-w-4xl grid-cols-1 overflow-hidden rounded-2xl bg-surface shadow-2xl md:grid-cols-[1.15fr_1fr]">
        {challenge ? <OtpStep /> : <CredentialsStep />}
        <BrandPanel />
      </div>
    </div>
  )
}
