import { useState, type FormEvent } from 'react'
import { GoldCoinIcon } from '../../components/ui/GoldCoinIcon'
import {
  getSellerPermitStatus,
  getSellerPermits,
  sellerTrackLogin,
  sellerTrackVerify,
  type PermitTrackerResult,
  type SellerPermitSummary,
} from '../../lib/api'
import { PermitTimeline } from './PermitTimeline'

function IdCardIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="3.5" y="5.5" width="17" height="13" rx="1.5" />
      <circle cx="8.5" cy="11" r="1.8" />
      <path d="M6.2 15.3c.4-1.4 1.6-2 2.3-2s1.9.6 2.3 2" strokeLinecap="round" />
      <path d="M13.5 9.5h4M13.5 12.5h4" strokeLinecap="round" />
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

function ChevronRightIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.3">
      <path d="M9 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function ChevronLeftIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.3">
      <path d="M15 6l-6 6 6 6" strokeLinecap="round" strokeLinejoin="round" />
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
        Permit Tracker
        <br />
        For Gold Sellers
      </p>
    </div>
  )
}

function LicenseStep({
  licenseNo,
  setLicenseNo,
  submitting,
  error,
  onSubmit,
}: {
  licenseNo: string
  setLicenseNo: (v: string) => void
  submitting: boolean
  error: string | null
  onSubmit: (e: FormEvent) => void
}) {
  return (
    <div className="flex flex-col justify-center gap-6 p-10 md:p-12">
      <div>
        <h1 className="text-3xl font-bold text-ink">Track your gold</h1>
        <p className="mt-2 text-sm text-ink-muted">Enter your mining dealer license number to track your submission.</p>
      </div>

      <div className="flex items-center gap-3 text-xs font-medium uppercase tracking-wider text-ink-muted">
        <span className="h-px flex-1 bg-border" />
        Verify your identity
        <span className="h-px flex-1 bg-border" />
      </div>

      <form onSubmit={onSubmit} className="flex flex-col gap-5">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="licenseNo" className="text-sm font-medium text-ink">
            Mining dealer license number
          </label>
          <div className="flex items-center gap-2 rounded-md border border-border bg-surface-alt px-3 focus-within:border-navy-700">
            <span className="text-ink-muted">
              <IdCardIcon />
            </span>
            <input
              id="licenseNo"
              value={licenseNo}
              onChange={(e) => setLicenseNo(e.target.value)}
              placeholder="e.g. DL.074/DSM"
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
          {submitting ? 'Sending code…' : 'Send verification code'}
          {!submitting && <ChevronRightIcon />}
        </button>
      </form>

      <p className="text-center text-xs text-ink-muted">&copy; {new Date().getFullYear()} Bank of Tanzania &middot; All rights reserved</p>
    </div>
  )
}

function OtpStep({
  maskedPhone,
  code,
  setCode,
  submitting,
  error,
  onSubmit,
  onBack,
}: {
  maskedPhone: string
  code: string
  setCode: (v: string) => void
  submitting: boolean
  error: string | null
  onSubmit: (e: FormEvent) => void
  onBack: () => void
}) {
  return (
    <div className="flex flex-col justify-center gap-6 p-10 md:p-12">
      <div>
        <h1 className="text-3xl font-bold text-ink">Verify it&apos;s you</h1>
        <p className="mt-2 text-sm text-ink-muted">Enter the 6-digit code sent to {maskedPhone}</p>
      </div>

      <div className="flex items-center gap-3 text-xs font-medium uppercase tracking-wider text-ink-muted">
        <span className="h-px flex-1 bg-border" />
        Enter verification code
        <span className="h-px flex-1 bg-border" />
      </div>

      <form onSubmit={onSubmit} className="flex flex-col gap-5">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="code" className="text-sm font-medium text-ink">
            Verification code
          </label>
          <div className="flex items-center gap-2 rounded-md border border-border bg-surface-alt px-3 focus-within:border-navy-700">
            <span className="text-ink-muted">
              <ShieldIcon />
            </span>
            <input
              id="code"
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

        <button
          type="submit"
          disabled={submitting || code.length !== 6}
          className="mt-1 inline-flex items-center justify-center gap-2 rounded-md bg-gold-500 px-5 py-3 text-sm font-semibold text-navy-950 transition-colors hover:bg-gold-400 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {submitting ? 'Verifying…' : 'Verify'}
          {!submitting && <ChevronRightIcon />}
        </button>
      </form>

      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center justify-center gap-1.5 text-center text-xs font-semibold text-ink-muted hover:text-ink"
      >
        <ChevronLeftIcon className="h-3.5 w-3.5" />
        Use a different license number
      </button>
    </div>
  )
}

/**
 * Public, no-login lookup for a gold seller to check their own registration
 * status. Deliberately holds the seller's short-lived token only in
 * component state, never localStorage - closing the tab (or a refresh)
 * requires a fresh OTP, which is safer on a shared/public computer than a
 * persistent session would be.
 */
export function SellerTrack() {
  const [step, setStep] = useState<'license' | 'otp' | 'permits' | 'detail'>('license')
  const [licenseNo, setLicenseNo] = useState('')
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [maskedPhone, setMaskedPhone] = useState('')
  const [code, setCode] = useState('')
  const [token, setToken] = useState<string | null>(null)
  const [sellerName, setSellerName] = useState('')
  const [permits, setPermits] = useState<SellerPermitSummary[]>([])
  const [result, setResult] = useState<PermitTrackerResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleLicenseSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      const challenge = await sellerTrackLogin(licenseNo.trim())
      setSessionId(challenge.sessionId)
      setMaskedPhone(challenge.maskedPhone)
      setStep('otp')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start verification')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleOtpSubmit(e: FormEvent) {
    e.preventDefault()
    if (!sessionId) return
    setError(null)
    setSubmitting(true)
    try {
      const verified = await sellerTrackVerify(sessionId, code)
      const list = await getSellerPermits(verified.token)
      setToken(verified.token)
      setSellerName(verified.sellerName)
      setPermits(list)
      setStep('permits')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleSelectPermit(permitNo: string) {
    if (!token) return
    setError(null)
    try {
      const data = await getSellerPermitStatus(token, permitNo)
      setResult(data)
      setStep('detail')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Permit not found')
    }
  }

  function reset() {
    setStep('license')
    setLicenseNo('')
    setSessionId(null)
    setCode('')
    setToken(null)
    setSellerName('')
    setPermits([])
    setResult(null)
    setError(null)
  }

  const isFormStep = step === 'license' || step === 'otp'

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-y-auto bg-neutral-800 p-4 py-10">
      <div
        className="pointer-events-none fixed -right-24 -bottom-24 h-96 w-96 rounded-full bg-gold-500 opacity-10 blur-3xl"
        aria-hidden="true"
      />

      <div
        className={`relative grid w-full overflow-hidden rounded-2xl bg-surface shadow-2xl ${
          isFormStep ? 'max-w-4xl grid-cols-1 md:grid-cols-[1.15fr_1fr]' : 'max-w-3xl grid-cols-1'
        }`}
      >
        {step === 'license' && (
          <LicenseStep
            licenseNo={licenseNo}
            setLicenseNo={setLicenseNo}
            submitting={submitting}
            error={error}
            onSubmit={handleLicenseSubmit}
          />
        )}

        {step === 'otp' && (
          <OtpStep
            maskedPhone={maskedPhone}
            code={code}
            setCode={setCode}
            submitting={submitting}
            error={error}
            onSubmit={handleOtpSubmit}
            onBack={reset}
          />
        )}

        {step === 'permits' && (
          <div className="flex flex-col gap-5 p-8 pb-14 md:p-10 md:pb-16">
            <div className="flex items-center gap-3 border-b border-border pb-5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gold-500 text-navy-950">
                <GoldCoinIcon className="h-6 w-6" />
              </span>
              <div>
                <h1 className="text-2xl font-bold text-ink">Your permits</h1>
                <p className="text-sm text-ink-muted">{sellerName} &middot; select a permit to see its status</p>
              </div>
            </div>

            {error && (
              <p role="alert" className="text-sm font-medium text-red-600">
                {error}
              </p>
            )}

            <div className="flex flex-col gap-3">
              {permits.map((p) => (
                <button
                  key={p.permitNo}
                  type="button"
                  onClick={() => handleSelectPermit(p.permitNo)}
                  className="group flex items-center justify-between rounded-lg border border-border bg-surface-alt px-5 py-4 text-left text-sm transition-all hover:-translate-y-0.5 hover:border-gold-400 hover:bg-gold-100 hover:shadow-md"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-navy-900">{p.permitNo}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                          p.status === 'in_transit' ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        {p.status === 'in_transit' ? 'In Transit' : 'Received'}
                      </span>
                    </div>
                    <p className="mt-1 text-ink-muted">
                      {p.mineralTypeName} &middot; {p.netWeightKg} kg &middot; to {p.destinationName}
                    </p>
                  </div>
                  <span
                    aria-hidden="true"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface text-ink-muted shadow-sm transition-all group-hover:bg-gold-500 group-hover:text-navy-950 group-hover:shadow"
                  >
                    <ChevronRightIcon className="h-4.5 w-4.5" />
                  </span>
                </button>
              ))}
              {permits.length === 0 && (
                <p className="rounded-md border border-dashed border-border px-4 py-8 text-center text-sm text-ink-muted">
                  No permits found for your account yet.
                </p>
              )}
            </div>

            <div className="mx-2 flex justify-center border-t border-border pt-7 pb-1 md:mx-4">
              <button
                type="button"
                onClick={reset}
                className="inline-flex items-center gap-1.5 rounded-md border border-border px-5 py-2.5 text-xs font-semibold text-ink-muted transition-colors hover:border-navy-300 hover:bg-surface-alt hover:text-ink"
              >
                <ChevronLeftIcon className="h-3.5 w-3.5" />
                Start over
              </button>
            </div>
          </div>
        )}

        {step === 'detail' && result && (
          <div className="flex flex-col gap-6 p-8 pb-14 md:p-10 md:pb-16">
            <PermitTimeline result={result} />
            <div className="mx-2 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-7 pb-1 md:mx-4">
              <button
                type="button"
                onClick={() => setStep('permits')}
                className="inline-flex items-center gap-2 rounded-md border border-navy-200 bg-navy-50 px-5 py-3 text-sm font-semibold text-navy-700 transition-colors hover:border-gold-400 hover:bg-gold-100 hover:text-gold-700"
              >
                <ChevronLeftIcon />
                Back to my permits
              </button>
              <button
                type="button"
                onClick={reset}
                className="inline-flex items-center gap-2 rounded-md border border-border px-5 py-3 text-sm font-semibold text-ink-muted transition-colors hover:border-navy-300 hover:bg-surface-alt hover:text-ink"
              >
                Start over
              </button>
            </div>
          </div>
        )}

        {isFormStep && <BrandPanel />}
      </div>
    </div>
  )
}
