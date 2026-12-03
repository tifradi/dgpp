import { useEffect, useState, type FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { PageHeader } from '../../components/ui/PageHeader'
import {
  getIcbsSettings,
  runIcbsSync,
  saveIcbsSettings,
  testIcbsConnection,
  type IcbsCodes,
  type IcbsSettings,
  type IcbsSyncResult,
} from '../../lib/api'

interface FieldDef {
  key: keyof IcbsCodes
  label: string
  column: string
  max: number
  hint?: string
}

const SECTIONS: { title: string; description: string; fields: FieldDef[] }[] = [
  {
    title: 'DR line - account funding gold purchases',
    description: 'One DR line per batch, for the batch total.',
    fields: [
      { key: 'drClientNo', label: 'Client no.', column: 'CLIENT_NO', max: 10 },
      { key: 'drAccountNo', label: 'Account no.', column: 'ACCOUNT_NO', max: 20 },
      { key: 'drAccountType', label: 'Account type', column: 'ACCOUNT_TYPE', max: 5 },
      { key: 'drBicCode', label: 'BIC code', column: 'BIC_CODE', max: 20 },
    ],
  },
  {
    title: 'CR lines - fixed clearing account',
    description: "One CR line per payment. The seller's own account goes in SUPPLIER_BANK_ACCT_NO.",
    fields: [
      { key: 'crClientNo', label: 'Client no.', column: 'CLIENT_NO', max: 10 },
      { key: 'crAccountNo', label: 'Account no.', column: 'ACCOUNT_NO', max: 20 },
      { key: 'crAccountType', label: 'Account type', column: 'ACCOUNT_TYPE', max: 5 },
      { key: 'crBicCode', label: 'BIC code', column: 'BIC_CODE', max: 20 },
    ],
  },
  {
    title: 'Batch details',
    description: 'Written on every line.',
    fields: [
      { key: 'paymentSource', label: 'Payment source', column: 'PAYMENT_SOURCE', max: 20 },
      { key: 'currencyCode', label: 'Currency', column: 'CCY', max: 5 },
      { key: 'currencyConversionType', label: 'Conversion type', column: 'CURRENCY_CONVERSION_TYPE', max: 20 },
      { key: 'countCategory', label: 'Count category', column: 'COUNT_CATEGORY', max: 30 },
      { key: 'directionCategory', label: 'Direction category', column: 'DIRECTION_CATEGORY', max: 30 },
    ],
  },
  {
    title: 'Status',
    description: 'DGPP writes the first status; iCBS changes it to OLD once loaded and reports the outcome in STATUS_DESCRIPTION.',
    fields: [
      { key: 'initialStatus', label: 'Status on submission', column: 'STATUS', max: 10 },
      {
        key: 'paidStatuses',
        label: 'Descriptions meaning paid',
        column: 'STATUS_DESCRIPTION',
        max: 100,
        hint: 'Comma-separated, e.g. PAID.',
      },
      {
        key: 'failedStatuses',
        label: 'Descriptions meaning failed',
        column: 'STATUS_DESCRIPTION',
        max: 100,
        hint: 'Comma-separated, e.g. REJECTED.',
      },
    ],
  },
]

const EMPTY_CODES: IcbsCodes = {
  drClientNo: '',
  drAccountNo: '',
  drAccountType: 'I',
  drBicCode: '',
  crClientNo: '',
  crAccountNo: '',
  crAccountType: 'R',
  crBicCode: '',
  paymentSource: 'GOLD',
  currencyCode: 'TZS',
  currencyConversionType: 'CORPORATE',
  countCategory: 'OneToMany',
  directionCategory: 'EXTERNAL',
  initialStatus: 'NEW',
  paidStatuses: 'PAID',
  failedStatuses: 'REJECTED',
}

function pickCodes(s: IcbsSettings): IcbsCodes {
  return Object.fromEntries(Object.keys(EMPTY_CODES).map((k) => [k, s[k as keyof IcbsCodes] ?? ''])) as unknown as IcbsCodes
}

const inputClass =
  'mt-1 w-full rounded-md border border-border bg-surface-alt px-3 py-2 font-mono text-sm outline-none focus:border-navy-700'

function SyncSummary({ sync }: { sync: IcbsSyncResult | null }) {
  if (!sync) return <p className="text-sm text-ink-muted">No sync has run since the server started.</p>
  return (
    <div className="text-sm text-ink">
      <p className="text-ink-muted">Last run {new Date(sync.ranAt).toLocaleString()}</p>
      {sync.error && <p className="mt-1 font-medium text-red-600">Error: {sync.error}</p>}
      {sync.skippedReason && <p className="mt-1 font-medium text-amber-700">Skipped: {sync.skippedReason}</p>}
      {!sync.error && !sync.skippedReason && (
        <>
          <p className="mt-1">
            Batches sent: <strong>{sync.batchesSent}</strong> ({sync.paymentsSent} payments) · Paid:{' '}
            <strong>{sync.completed}</strong> · Rejected: <strong>{sync.failed}</strong>
          </p>
          {(sync.batchesFailed > 0 || sync.paymentsHeld > 0) && (
            <p className="mt-1 text-red-600">
              {sync.batchesFailed > 0 && `${sync.batchesFailed} batch(es) failed and will be retried. `}
              {sync.paymentsHeld > 0 && `${sync.paymentsHeld} payment(s) held back - see Payment Instructions.`}
            </p>
          )}
        </>
      )}
    </div>
  )
}

export function IcbsSetup() {
  const [settings, setSettings] = useState<IcbsSettings | null>(null)
  const [codes, setCodes] = useState<IcbsCodes>(EMPTY_CODES)
  const [nextBatchNo, setNextBatchNo] = useState('')
  const [nextPaymentId, setNextPaymentId] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState<null | 'save' | 'toggle' | 'test' | 'sync'>(null)

  function apply(s: IcbsSettings) {
    setSettings(s)
    setCodes(pickCodes(s))
    setNextBatchNo(s.nextBatchNo == null ? '' : String(s.nextBatchNo))
    setNextPaymentId(s.nextPaymentId == null ? '' : String(s.nextPaymentId))
  }

  useEffect(() => {
    getIcbsSettings()
      .then(apply)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load iCBS setup'))
  }, [])

  async function run(kind: NonNullable<typeof busy>, fn: () => Promise<void>) {
    setError(null)
    setNotice(null)
    setBusy(kind)
    try {
      await fn()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed')
    } finally {
      setBusy(null)
    }
  }

  const formValues = () => ({ ...codes, nextBatchNo: nextBatchNo.trim() || null, nextPaymentId: nextPaymentId.trim() || null })

  function handleSave(e: FormEvent) {
    e.preventDefault()
    void run('save', async () => {
      apply(await saveIcbsSettings(formValues()))
      setNotice('iCBS setup saved.')
    })
  }

  function handleToggle() {
    if (!settings) return
    void run('toggle', async () => {
      apply(await saveIcbsSettings({ ...formValues(), enabled: !settings.enabled }))
      setNotice(settings.enabled ? 'Payments to iCBS switched off.' : 'Payments to iCBS switched on.')
    })
  }

  function handleTest() {
    void run('test', async () => {
      const r = await testIcbsConnection()
      if (r.ok) setNotice(r.message)
      else setError(r.message)
    })
  }

  function handleSync() {
    void run('sync', async () => {
      const r = await runIcbsSync()
      setSettings((prev) => (prev ? { ...prev, lastSync: r } : prev))
    })
  }

  if (!settings) {
    return (
      <>
        <PageHeader title="iCBS Setup" />
        {error && <p className="text-sm font-medium text-red-600">{error}</p>}
      </>
    )
  }

  const missing = new Set(settings.missing)

  return (
    <>
      <PageHeader
        title="iCBS Setup"
        description="What DGPP writes to iCBS (ICBS_PAYMENT_INTERFACE). Pending payments are sent as one batch per sync - only while this is switched on."
      />

      <div className="mb-6 grid gap-4 md:grid-cols-2">
        <div className="rounded-md border border-border bg-surface p-4">
          <p className="text-sm font-medium text-ink">Status</p>
          <p className={`mt-1 text-lg font-bold ${settings.enabled ? 'text-emerald-700' : 'text-ink-muted'}`}>
            {settings.enabled ? 'Sending payments to iCBS' : 'Switched off'}
          </p>
          {!settings.connectionConfigured && (
            <p className="mt-1 text-sm font-medium text-red-600">
              The iCBS connection is not configured on the server (ICBS_DB_* in .env).
            </p>
          )}
          {settings.missing.length > 0 && (
            <p className="mt-1 text-sm text-amber-700">{settings.missing.length} required field(s) still empty.</p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              type="button"
              variant={settings.enabled ? 'ghost' : 'primary'}
              onClick={handleToggle}
              disabled={busy !== null || (!settings.enabled && settings.missing.length > 0)}
            >
              {busy === 'toggle' ? 'Saving…' : settings.enabled ? 'Switch off' : 'Switch on'}
            </Button>
            <Button type="button" variant="ghost" onClick={handleTest} disabled={busy !== null}>
              {busy === 'test' ? 'Testing…' : 'Test connection'}
            </Button>
          </div>
        </div>
        <div className="rounded-md border border-border bg-surface p-4">
          <p className="text-sm font-medium text-ink">Sync</p>
          <div className="mt-1">
            <SyncSummary sync={settings.lastSync} />
          </div>
          <div className="mt-3">
            <Button type="button" variant="ghost" onClick={handleSync} disabled={busy !== null}>
              {busy === 'sync' ? 'Syncing…' : 'Sync now'}
            </Button>
          </div>
        </div>
      </div>

      {error && <p className="mb-4 text-sm font-medium text-red-600">{error}</p>}
      {notice && <p className="mb-4 text-sm font-medium text-emerald-700">{notice}</p>}

      <form onSubmit={handleSave} className="space-y-6">
        {SECTIONS.map((section) => (
          <fieldset key={section.title} className="rounded-md border border-border bg-surface p-4">
            <legend className="px-1 text-sm font-semibold text-navy-900">{section.title}</legend>
            <p className="mb-3 text-sm text-ink-muted">{section.description}</p>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {section.fields.map((f) => (
                <div key={f.key}>
                  <label htmlFor={f.key} className="text-sm font-medium text-ink">
                    {f.label}
                    {missing.has(f.key) && <span className="ml-1 text-red-600">*</span>}
                  </label>
                  <input
                    id={f.key}
                    value={codes[f.key]}
                    maxLength={f.max}
                    required
                    onChange={(e) => setCodes((prev) => ({ ...prev, [f.key]: e.target.value }))}
                    className={inputClass}
                  />
                  <p className="mt-1 text-xs text-ink-muted">
                    {f.column} · max {f.max}
                    {f.hint && <span className="block">{f.hint}</span>}
                  </p>
                </div>
              ))}
            </div>
          </fieldset>
        ))}

        <fieldset className="rounded-md border border-border bg-surface p-4">
          <legend className="px-1 text-sm font-semibold text-navy-900">Numbering</legend>
          <p className="mb-3 text-sm text-ink-muted">
            DGPP generates BATCH_NO and a unique PAYMENT_ID for every line. Leave blank to continue after the highest number
            already in iCBS.
          </p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label htmlFor="nextBatchNo" className="text-sm font-medium text-ink">
                Next batch no.
              </label>
              <input
                id="nextBatchNo"
                inputMode="numeric"
                value={nextBatchNo}
                onChange={(e) => setNextBatchNo(e.target.value.replace(/\D/g, ''))}
                placeholder="auto"
                className={inputClass}
              />
              <p className="mt-1 text-xs text-ink-muted">BATCH_NO</p>
            </div>
            <div>
              <label htmlFor="nextPaymentId" className="text-sm font-medium text-ink">
                Next payment ID
              </label>
              <input
                id="nextPaymentId"
                inputMode="numeric"
                value={nextPaymentId}
                onChange={(e) => setNextPaymentId(e.target.value.replace(/\D/g, ''))}
                placeholder="auto"
                className={inputClass}
              />
              <p className="mt-1 text-xs text-ink-muted">PAYMENT_ID</p>
            </div>
          </div>
        </fieldset>

        <div className="flex items-center gap-4">
          <Button type="submit" disabled={busy !== null}>
            {busy === 'save' ? 'Saving…' : 'Save setup'}
          </Button>
          {settings.updatedAt && (
            <p className="text-sm text-ink-muted">
              Last changed {new Date(settings.updatedAt).toLocaleString()}
              {settings.updatedByName && ` by ${settings.updatedByName}`}
            </p>
          )}
        </div>
      </form>
    </>
  )
}
