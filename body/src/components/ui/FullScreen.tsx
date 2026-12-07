import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { IconButton } from './Button'

/** Schermvullend paneel boven de app (bijv. oefeningenkiezer) */
export function FullScreen({ open, onClose, title, action, children, footer }: { open: boolean; onClose: () => void; title: string; action?: ReactNode; children: ReactNode; footer?: ReactNode }) {
  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [open])
  if (!open) return null
  return createPortal(
    <div className="fixed inset-0 z-[55] flex animate-fade justify-center bg-midnight/95 backdrop-blur-xl" role="dialog" aria-modal="true" aria-label={title}>
      <div className="flex w-full max-w-[480px] flex-col pt-safe">
        <header className="flex items-center gap-xs px-sm py-xs">
          <IconButton label="Sluiten" onClick={onClose}>
            <X />
          </IconButton>
          <h2 className="flex-1 text-title">{title}</h2>
          {action}
        </header>
        <div className="flex-1 overflow-y-auto overscroll-contain px-md pb-md">{children}</div>
        {footer && <div className="px-md pb-[max(env(safe-area-inset-bottom),16px)] pt-xs">{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}
