export function GoldCoinIcon({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      {/* stacked coin edges */}
      <ellipse cx="50" cy="68" rx="30" ry="9" fill="currentColor" opacity="0.35" />
      <ellipse cx="50" cy="61" rx="30" ry="9" fill="currentColor" opacity="0.6" />
      {/* top coin */}
      <ellipse cx="50" cy="52" rx="30" ry="12" fill="currentColor" />
      <ellipse
        cx="50"
        cy="52"
        rx="21"
        ry="7.5"
        fill="none"
        stroke="#fff"
        strokeOpacity="0.5"
        strokeWidth="2"
      />
      {/* sparkle */}
      <path
        d="M76 24 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3 Z"
        fill="currentColor"
      />
    </svg>
  )
}
