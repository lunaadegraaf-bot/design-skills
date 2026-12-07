import { useId } from 'react'
import { cn } from '@/lib/cn'

type Props = {
  /** 0..1 (mag hoger dan 1, ring blijft vol) */
  value: number
  size?: number
  stroke?: number
  tone?: 'rose' | 'blush' | 'lilac'
  className?: string
  children?: React.ReactNode
  label?: string
}

const tones = {
  rose: ['var(--color-mauve)', 'var(--color-rose)'],
  blush: ['var(--color-rose)', 'var(--color-blush)'],
  lilac: ['var(--color-mauve)', 'var(--color-lilac)'],
} as const

export function ProgressRing({ value, size = 88, stroke = 9, tone = 'rose', className, children, label }: Props) {
  const id = useId()
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const v = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0))
  const [from, to] = tones[tone]
  return (
    <div
      className={cn('relative inline-grid place-items-center', className)}
      style={{ width: size, height: size }}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(v * 100)}
    >
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={from} />
            <stop offset="1" stopColor={to} />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-track)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={`url(#${id})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - v)}
          style={{ transition: 'stroke-dashoffset 600ms var(--ease-soft)', filter: 'drop-shadow(0 0 6px rgb(240 85 168 / 0.35))' }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  )
}
