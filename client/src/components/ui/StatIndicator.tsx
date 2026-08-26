interface StatIndicatorProps {
  label: string
  value: string
  change?: string
  trend?: 'up' | 'down' | 'flat'
}

const trendClasses: Record<NonNullable<StatIndicatorProps['trend']>, string> = {
  up: 'text-emerald-600',
  down: 'text-red-600',
  flat: 'text-ink-muted',
}

export function StatIndicator({
  label,
  value,
  change,
  trend = 'flat',
}: StatIndicatorProps) {
  return (
    <div className="flex flex-col gap-1 border-l-4 border-gold-500 bg-surface px-4 py-3 shadow-sm">
      <span className="text-xs font-medium uppercase tracking-wide text-ink-muted">
        {label}
      </span>
      <span className="text-2xl font-semibold text-navy-900">{value}</span>
      {change && (
        <span className={`text-xs font-medium ${trendClasses[trend]}`}>
          {change}
        </span>
      )}
    </div>
  )
}
