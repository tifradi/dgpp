import type { PaymentStage } from '../../lib/api'
import { STAGE_SHORT_LABELS } from './stages'

const COLORS: Record<PaymentStage, string> = {
  received: 'bg-slate-200 text-slate-800',
  verification: 'bg-amber-100 text-amber-800',
  processing_payment: 'bg-blue-100 text-blue-800',
  payment_completed: 'bg-emerald-100 text-emerald-800',
}

export function StageBadge({ stage }: { stage: PaymentStage }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${COLORS[stage]}`}
    >
      {STAGE_SHORT_LABELS[stage]}
    </span>
  )
}
