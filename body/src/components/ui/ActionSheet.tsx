import type { ReactNode } from 'react'
import { Sheet } from './Sheet'
import { cn } from '@/lib/cn'

export type Action = { label: string; icon?: ReactNode; onSelect: () => void; danger?: boolean }

/** Lijst met acties in een onderblad (vervangt een contextmenu) */
export function ActionSheet({ open, onClose, title, actions }: { open: boolean; onClose: () => void; title?: string; actions: Action[] }) {
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <div className="glass overflow-hidden rounded-card !shadow-none">
        {actions.map((a) => (
          <button
            key={a.label}
            type="button"
            onClick={() => {
              onClose()
              a.onSelect()
            }}
            className={cn(
              'flex min-h-14 w-full items-center gap-sm border-b border-line px-md text-left text-body last:border-b-0 active:bg-white/5 [&_svg]:size-5',
              a.danger ? 'text-danger' : 'text-mist [&_svg]:text-blush',
            )}
          >
            {a.icon}
            {a.label}
          </button>
        ))}
      </div>
    </Sheet>
  )
}
