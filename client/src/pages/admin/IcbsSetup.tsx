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
    title: 'Debit account (funds gold purchases)',
    description: 'The iCBS account every gold purchase payment is drawn from.',
    fields: [
      { key: 'drBusinessUnit', label: 'Business unit', column: 'DR_BUSINESS_UNIT', max: 6 },
      { key: 'drAccountCode', label: 'Account code', column: 'DR_ACCOUNT_CODE', max: 15 },
      { key: 'drClientNo', label: 'Client no.', column: 'DR_CLIENT_NO', max: 6 },
      { key: 'drActivityCode', label: 'Activity code', column: 'DR_ACTIVITY_CODE', max: 13 },
      { key: 'drFutureSeg', label: 'Future segment', column: 'DR_FUTURE_SEG', max: 6 },
    ],
  },
  {
    title: 'Credit side',
    description: 'GL codes for the credit leg of each payment.',
    fields: [
      { key: 'crBusinessUnit', label: 'Business unit', column: 'CR_BUSINESS_UNIT', max: 6 },
      { key: 'crAccountCode', label: 'Account code', column: 'CR_ACCOUNT_CODE', max: 15 },
      { key: 'crClientNo', label: 'Client no.', column: 'CR_CLIENT_NO', max: 6 },
      { key: 'crActivityCode', label: 'Activity code', column: 'CR_ACTIVITY_CODE', max: 13 },
      { key: 'benFutureSeg', label: 'Beneficiary future segment', column: 'BEN_FUTURE_SEG', max: 6 },
    ],
  },
  {
    title: 'Routing',
    description: 'How iCBS processes the payment.',
    fields: [
      { key: 'paymentMethod', label: 'Payment method', column: 'PAYMENT_METHOD', max: 15 },
      { key: 'transactionType', label: 'Transaction type', column: 'TRANSACTION_TYPE', max: 4 },
      { key: 'sourceModule', label: 'Source module', column: 'SOURCE_MODULE', max: 2 },
      { key: 'wsId', label: 'Workstation ID', column: 'WS_ID', max: 15 },
      { key: 'currencyCode', label: 'Currency', column: 'CURRENCY_CODE', max: 3 },
    ],
  },
  {
    title: 'Transaction status',
    description: 'The TRANSACTION_STATUS DGPP writes, and the values iCBS sets to report the outcome.',
    fields: [
      { key: 'initialStatus', label: 'Status on submission', column: 'TRANSACTION_STATUS', max: 1 },
      {
        key: 'paidStatuses',
        label: 'Statuses meaning paid',
        column: 'TRANSACTION_STATUS',
        max: 50,
        hint: 'Comma-separated, e.g. P,C. Leave blank until iCBS confirms them - payments then stay pending in DGPP.',
      },
      {
        key: 'failedStatuses',
        label: 'Statuses meaning failed',
        column: 'TRANSACTION_STATUS',
        max: 50,
        hint: 'Comma-separated, e.g. R,F.',
      },
    ],
  },
]

const EMPTY_CODES: IcbsCodes = {
  drBusinessUnit: '',
  drAccountCode: '',
  drClientNo: '',
  drActivityCode: '',
  drFutureSeg: '',
  crBusinessUnit: '',
  crAccountCode: '',
  crClientNo: '',
  crActivityCode: '',
  benFutureSeg: '',
  paymentMethod: '',
  transactionType: '',
  sourceModule: '',
  wsId: '',
  currencyCode: 'TZS',
  initialStatus: 'V',
  paidStatuses: '',
  failedStatuses: '',
}

function pickCodes(s: IcbsSettings): IcbsCodes {
  return Object.fromEntries(Object.keys(EMPTY_CODES).map((k) => [k, s[k as keyof IcbsCodes] ?? ''])) as unknown as IcbsCodes
}

function SyncSummary({ sync }: { sync: IcbsSyncResult | null }) {
  if (!sync) return <p className="text-sm text-ink-muted">No sync has run since the server started.</p>
  return (
    <div className="text-sm text-ink">
      <p className="text-ink-muted">Last run {new Date(sync.ranAt).toLocaleString()}</p>
      {sync.error && <p className="mt-1 font-medium text-red-600">Error: {sync.error}</p>}
      {sync.skippedReason && <p className="mt-1 font-medium text-amber-700">Skipped: {sync.skippedReason}</p>}
      {!sync.error && !sync.skippedReason && (
        <p className="mt-1">
          Sent to iCBS: <strong>{sync.pushed}</strong>
          {sync.pushFailed > 0 && <span className="text-red-600"> ({sync.pushFailed} failed - see Payment Instructions)</span>}
          {' · '}Paid: <strong>{sync.completed}</strong> · Failed: <strong>{sync.failed}</strong>
        </p>
      )}
    </div>
  )
}

export function IcbsSetup() {
  const [settings, setSettings] = useState<IcbsSettings | null>(null)
  const [codes, setCodes] = useState<IcbsCodes>(EMPTY_CODES)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState<null | 'save' | 'toggle' | 'test' | 'sync'>(null)

  function apply(s: IcbsSettings) {
    setSettings(s)
    setCodes(pickCodes(s))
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

  function handleSave(e: FormEvent) {
    e.preventDefault()
    void run('save', async () => {
      apply(await saveIcbsSettings(codes))
      setNotice('iCBS setup saved.')
    })
  }

  function handleToggle() {
    if (!settings) return
    void run('toggle', async () => {
      apply(await saveIcbsSettings({ ...codes, enabled: !settings.enabled }))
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
        description="Codes DGPP writes to iCBS (DGPP_INTERFACE) for every payment instruction. Payments are only sent while this is switched on."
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
            <p className="mt-1 text-sm text-amber-700">{settings.missing.length} required code(s) still empty.</p>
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
                    onChange={(e) => setCodes((prev) => ({ ...prev, [f.key]: e.target.value }))}
                    className="mt-1 w-full rounded-md border border-border bg-surface-alt px-3 py-2 font-mono text-sm outline-none focus:border-navy-700"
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
