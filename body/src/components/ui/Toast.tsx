import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

type Msg = { id: number; text: string }
let push: ((text: string) => void) | null = null

/** Korte melding onderin het scherm */
export function toast(text: string) {
  push?.(text)
}

export function ToastHost() {
  const [msgs, setMsgs] = useState<Msg[]>([])
  useEffect(() => {
    push = (text) => {
      const id = Date.now() + Math.random()
      setMsgs((m) => [...m, { id, text }])
      setTimeout(() => setMsgs((m) => m.filter((x) => x.id !== id)), 2600)
    }
    return () => {
      push = null
    }
  }, [])
  return createPortal(
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-[max(env(safe-area-inset-top),12px)] z-[70] flex flex-col items-center gap-xs px-md">
      {msgs.map((m) => (
        <div key={m.id} className="glass animate-rise rounded-pill px-md py-sm text-caption shadow-glow-strong">
          {m.text}
        </div>
      ))}
    </div>,
    document.body,
  )
}
