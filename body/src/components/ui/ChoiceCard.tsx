import type { ReactNode } from 'react'
import { Check } from 'lucide-react'
import { cn } from '@/lib/cn'

/** Grote selecteerbare kaart (radio) */
export function ChoiceCard({
  selected,
  onSelect,
  title,
  text,
  icon,
}: {
  selected: boolean
  onSelect: () => void
  title: string
  text?: string
  icon?: ReactNode
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        'glass flex min-h-16 w-full items-center gap-sm rounded-card px-md py-sm text-left transition-all duration-200 ease-soft active:scale-[0.98]',
        selected && 'border-rose/70 shadow-glow-strong',
      )}
    >
      {icon && (
        <span
          className={cn(
            'grid size-10 shrink-0 place-items-center rounded-full border border-line [&_svg]:size-5',
            selected ? 'bg-rose-glow text-mist' : 'bg-pink-plum text-blush',
          )}
        >
          {icon}
        </span>
      )}
      <span className="flex-1">
        <span className="block text-body font-semibold">{title}</span>
        {text && <span className="block text-caption text-muted">{text}</span>}
      </span>
      <span
        className={cn(
          'grid size-6 shrink-0 place-items-center rounded-full border transition-colors',
          selected ? 'border-rose bg-rose text-mist' : 'border-line',
        )}
      >
        {selected && <Check className="size-4" strokeWidth={3} />}
      </span>
    </button>
  )
}
