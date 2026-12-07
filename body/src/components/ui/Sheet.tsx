import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

/** Onderblad (bottom sheet) voor bevestigingen en formulieren */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title?: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end justify-center" role="dialog" aria-modal="true" aria-label={title}>
      <button aria-label="Sluiten" className="absolute inset-0 animate-fade bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="glass relative w-full max-w-[480px] animate-rise rounded-t-[28px] border-b-0 bg-plum/95 px-md pb-[max(env(safe-area-inset-bottom),16px)] pt-sm">
        <div className="mx-auto mb-sm h-1 w-10 rounded-full bg-line" />
        {title && <h2 className="mb-sm text-title">{title}</h2>}
        {children}
      </div>
    </div>,
    document.body,
  )
}
