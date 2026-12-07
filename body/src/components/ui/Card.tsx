import type { HTMLAttributes, ReactNode } from 'react'
import { cn } from '@/lib/cn'

type Props = HTMLAttributes<HTMLDivElement> & {
  /** Vertraging van de opkomst-animatie in ms, voor gestapelde kaarten */
  delay?: number
  padded?: boolean
}

export function Card({ className, delay = 0, padded = true, style, ...rest }: Props) {
  return (
    <div
      className={cn('glass animate-rise rounded-card', padded && 'p-md', className)}
      style={{ animationDelay: `${delay}ms`, ...style }}
      {...rest}
    />
  )
}

export function CardHeader({
  title,
  icon,
  action,
}: {
  title: ReactNode
  icon?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="mb-sm flex items-center justify-between gap-xs">
      <div className="flex items-center gap-xs text-caption font-medium text-muted">
        {icon && <span className="text-blush [&_svg]:size-4">{icon}</span>}
        {title}
      </div>
      {action}
    </div>
  )
}
