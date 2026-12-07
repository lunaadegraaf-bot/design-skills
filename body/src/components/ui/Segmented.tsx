import { cn } from '@/lib/cn'

type Option<T extends string> = { value: T; label: string }

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  className,
}: {
  options: Option<T>[]
  value: T
  onChange: (v: T) => void
  className?: string
}) {
  return (
    <div role="tablist" className={cn('glass flex rounded-pill p-1', className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            'min-h-11 flex-1 rounded-pill px-sm text-caption font-semibold transition-all duration-200 ease-soft',
            o.value === value ? 'bg-rose-glow text-mist shadow-glow' : 'text-muted',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
