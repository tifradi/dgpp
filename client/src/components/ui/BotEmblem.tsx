export function BotEmblem({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <circle cx="50" cy="50" r="47" fill="none" stroke="currentColor" strokeWidth="1.5" />
      {/* torch */}
      <path
        d="M50 24c-3 4-3 8 0 11s3 7 0 10"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <rect x="47" y="45" width="6" height="24" rx="1.5" fill="currentColor" />
      <path d="M42 69h16l-2 6H44l-2-6Z" fill="currentColor" />
      {/* laurel branches */}
      {[0, 1, 2, 3, 4].map((i) => (
        <g key={`l-${i}`} transform={`rotate(${-40 + i * 10} 50 50)`}>
          <ellipse cx="24" cy="50" rx="6" ry="2.6" fill="currentColor" />
        </g>
      ))}
      {[0, 1, 2, 3, 4].map((i) => (
        <g key={`r-${i}`} transform={`rotate(${40 - i * 10} 50 50)`}>
          <ellipse cx="76" cy="50" rx="6" ry="2.6" fill="currentColor" />
        </g>
      ))}
    </svg>
  )
}
