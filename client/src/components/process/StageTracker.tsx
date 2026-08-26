import type { PaymentStage } from '../../lib/api'
import { STAGE_LABELS, STAGE_ORDER } from './stages'

function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5">
      <path d="m5 12.5 4.5 4.5L19 7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function StageTracker({ stage }: { stage: PaymentStage }) {
  const currentIndex = STAGE_ORDER.indexOf(stage)

  return (
    <ol className="flex flex-col gap-0 sm:flex-row sm:items-start">
      {STAGE_ORDER.map((step, index) => {
        const isComplete = index < currentIndex
        const isCurrent = index === currentIndex
        const isLast = index === STAGE_ORDER.length - 1

        return (
          <li key={step} className="flex flex-1 items-start sm:flex-col">
            <div className="flex items-center sm:w-full">
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 text-sm font-semibold ${
                  isComplete
                    ? 'border-navy-800 bg-navy-800 text-white'
                    : isCurrent
                      ? 'border-gold-500 bg-gold-500 text-navy-950'
                      : 'border-border bg-surface text-ink-muted'
                }`}
              >
                {isComplete ? <CheckIcon /> : index + 1}
              </span>
              {!isLast && (
                <span
                  className={`hidden flex-1 sm:mx-2 sm:block sm:h-0.5 ${
                    isComplete ? 'bg-navy-800' : 'bg-border'
                  }`}
                />
              )}
            </div>
            <p
              className={`ml-3 mt-0 text-sm sm:ml-0 sm:mt-2 ${
                isCurrent ? 'font-semibold text-navy-900' : 'text-ink-muted'
              }`}
            >
              {STAGE_LABELS[step]}
            </p>
            {!isLast && <span className="my-2 ml-4 h-6 w-0.5 bg-border sm:hidden" />}
          </li>
        )
      })}
    </ol>
  )
}
