import { useRef, useState, type ReactNode } from 'react'
import { Trash2 } from 'lucide-react'

/** Rij die je naar links veegt om te verwijderen */
export function SwipeRow({ children, onDelete, label = 'Verwijderen' }: { children: ReactNode; onDelete: () => void; label?: string }) {
  const [dx, setDx] = useState(0)
  const start = useRef<{ x: number; y: number } | null>(null)
  const horizontal = useRef<boolean | null>(null)
  const OPEN = -88

  return (
    <div className="relative overflow-hidden">
      <button
        type="button"
        aria-label={label}
        onClick={onDelete}
        className="absolute inset-y-0 right-0 flex w-[88px] items-center justify-center bg-danger/85 text-mist"
        tabIndex={dx < -40 ? 0 : -1}
      >
        <Trash2 className="size-5" />
      </button>
      <div
        className="relative bg-plum transition-transform duration-200 ease-soft"
        style={{ transform: `translateX(${dx}px)`, transitionDuration: start.current ? '0ms' : undefined }}
        onPointerDown={(e) => {
          start.current = { x: e.clientX, y: e.clientY }
          horizontal.current = null
        }}
        onPointerMove={(e) => {
          if (!start.current) return
          const mx = e.clientX - start.current.x
          const my = e.clientY - start.current.y
          if (horizontal.current == null && (Math.abs(mx) > 8 || Math.abs(my) > 8)) horizontal.current = Math.abs(mx) > Math.abs(my)
          if (horizontal.current) setDx(Math.max(-140, Math.min(0, mx + (dx <= OPEN ? OPEN : 0))))
        }}
        onPointerUp={() => {
          const wasSwipe = horizontal.current
          start.current = null
          if (!wasSwipe) return
          if (dx < -130) onDelete()
          setDx(dx < OPEN / 2 ? OPEN : 0)
        }}
        onPointerCancel={() => {
          start.current = null
          setDx(0)
        }}
        onClickCapture={(e) => {
          // een veeg is geen tik
          if (horizontal.current || dx !== 0) {
            e.stopPropagation()
            e.preventDefault()
            if (!horizontal.current) setDx(0)
            horizontal.current = null
          }
        }}
      >
        <div style={{ touchAction: 'pan-y' }}>{children}</div>
      </div>
    </div>
  )
}
