import type { ReactNode } from 'react'

interface CardProps {
  title: string
  description: string
  href?: string
  icon?: ReactNode
}

export function Card({ title, description, href = '#', icon }: CardProps) {
  return (
    <div className="flex flex-col gap-3 rounded-md border border-border bg-surface p-6 shadow-sm transition-shadow hover:shadow-md">
      {icon && (
        <div className="flex h-10 w-10 items-center justify-center rounded-sm bg-gold-100 text-gold-600">
          {icon}
        </div>
      )}
      <h3 className="text-lg font-semibold text-navy-900">{title}</h3>
      <p className="text-sm leading-relaxed text-ink-muted">{description}</p>
      <a
        href={href}
        className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-navy-700 hover:text-gold-600"
      >
        Read more
        <span aria-hidden="true">&rarr;</span>
      </a>
    </div>
  )
}
