import { cn } from '@/lib/cn'

type Props = {
  value: number // 0..1
  className?: string
  tone?: 'rose' | 'lilac' | 'blush'
  height?: number
  label?: string
}

const fills = {
  rose: 'bar-rose',
  lilac: 'bg-lilac',
  blush: 'bg-blush',
}

export function ProgressBar({ value, className, tone = 'rose', height = 8, label }: Props) {
  const v = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0))
  return (
    <div
      className={cn('w-full overflow-hidden rounded-pill bg-track', className)}
      style={{ height }}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(v * 100)}
    >
      <div
        className={cn('h-full rounded-pill transition-[width] duration-500 ease-soft', fills[tone])}
        style={{ width: `${v * 100}%`, boxShadow: '0 0 10px rgb(240 85 168 / 0.45)' }}
      />
    </div>
  )
}
