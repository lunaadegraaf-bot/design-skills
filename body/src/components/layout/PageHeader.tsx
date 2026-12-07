import type { ReactNode } from 'react'

export function PageHeader({ title, subtitle, action }: { title: ReactNode; subtitle?: ReactNode; action?: ReactNode }) {
  return (
    <header className="flex items-end justify-between gap-sm pb-md pt-lg">
      <div>
        {subtitle && <p className="text-caption text-muted">{subtitle}</p>}
        <h1 className="text-heading">{title}</h1>
      </div>
      {action}
    </header>
  )
}
