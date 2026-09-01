import type { PermitTrackerResult, PermitTrackerStage } from '../../lib/api'

const STATUS_STYLES: Record<string, string> = {
  completed: 'bg-emerald-100 text-emerald-700 border-emerald-300',
  current: 'bg-gold-100 text-gold-700 border-gold-400',
  pending: 'bg-slate-100 text-slate-500 border-slate-200',
  disputed: 'bg-red-100 text-red-700 border-red-300',
}

const STATUS_LABELS: Record<string, string> = {
  completed: 'Done',
  current: 'In progress',
  pending: 'Pending',
  disputed: 'Disputed',
}

function formatDate(date: string | null): string | null {
  if (!date) return null
  const parsed = new Date(date)
  if (Number.isNaN(parsed.getTime())) return date
  return parsed.toLocaleDateString('en-TZ', { year: 'numeric', month: 'short', day: 'numeric' })
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5">
      <path d="M5 13l4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function DisputeIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5">
      <path d="M12 8.5v4.25M12 15.75h.01" strokeLinecap="round" />
      <path
        d="M10.3 4.3 2.9 17a1.5 1.5 0 0 0 1.3 2.2h15.6a1.5 1.5 0 0 0 1.3-2.2L13.7 4.3a1.5 1.5 0 0 0-3.4 0Z"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function PermitBadgeIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="4" y="4" width="16" height="16" rx="2.5" />
      <path d="M8 9.5h8M8 13.5h5" strokeLinecap="round" />
    </svg>
  )
}

function StageMarker({ index, status }: { index: number; status: PermitTrackerStage['status'] }) {
  if (status === 'completed') {
    return (
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-emerald-400 bg-emerald-500 text-white shadow-sm">
        <CheckIcon />
      </span>
    )
  }
  if (status === 'disputed') {
    return (
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-red-400 bg-red-500 text-white shadow-sm">
        <DisputeIcon />
      </span>
    )
  }
  if (status === 'current') {
    return (
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-gold-500 bg-gold-100 text-sm font-bold text-gold-700 shadow-sm ring-4 ring-gold-100">
        {index + 1}
      </span>
    )
  }
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-border bg-surface-alt text-sm font-bold text-ink-muted">
      {index + 1}
    </span>
  )
}

export function PermitTimeline({ result }: { result: PermitTrackerResult }) {
  return (
    <div className="rounded-md border border-border bg-surface p-6 shadow-sm">
      <div className="mb-6 flex items-center gap-3 border-b border-border pb-5">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-navy-900 text-white">
          <PermitBadgeIcon />
        </span>
        <div>
          <p className="text-lg font-bold text-navy-900">{result.permitNo}</p>
          <p className="text-sm text-ink-muted">
            {result.sellerName} &middot; {result.mineralTypeName} &middot; {result.netWeightKg} kg
          </p>
        </div>
      </div>

      <ol className="flex flex-col">
        {result.stages.map((stage, i) => {
          const isLast = i === result.stages.length - 1
          const lineActive = stage.status === 'completed' || stage.status === 'disputed'
          return (
            <li key={stage.key} className="flex gap-4">
              <div className="flex flex-col items-center">
                <StageMarker index={i} status={stage.status} />
                {!isLast && (
                  <span className={`my-1 w-0.5 flex-1 rounded-full ${lineActive ? 'bg-emerald-300' : 'bg-border'}`} />
                )}
              </div>
              <div className="flex-1 pb-6">
                <div
                  className={`rounded-lg px-4 py-3 ${
                    stage.status === 'current' ? 'border border-gold-300 bg-gold-50' : ''
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-navy-900">{stage.label}</p>
                    <span className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${STATUS_STYLES[stage.status]}`}>
                      {STATUS_LABELS[stage.status]}
                    </span>
                  </div>
                  {formatDate(stage.date) && <p className="mt-1 text-xs text-ink-muted">{formatDate(stage.date)}</p>}
                  {stage.detail && <p className="mt-1 text-sm text-ink-muted">{stage.detail}</p>}
                </div>
              </div>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
