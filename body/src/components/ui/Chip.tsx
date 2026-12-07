import type { ButtonHTMLAttributes } from 'react'
import { cn } from '@/lib/cn'

export function Chip({ active, className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={cn(
        'min-h-9 shrink-0 rounded-pill border px-sm text-caption font-medium transition-all duration-150 active:scale-95',
        active ? 'border-rose/70 bg-rose/20 text-blush shadow-glow' : 'border-line bg-white/[0.03] text-muted',
        className,
      )}
      {...rest}
    />
  )
}
