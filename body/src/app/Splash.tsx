import { useEffect, useState } from 'react'
import { Logo } from '@/components/ui'

/** Kort splash-scherm bij het openen van de app */
export function Splash({ onDone }: { onDone: () => void }) {
  const [leaving, setLeaving] = useState(false)
  useEffect(() => {
    const a = setTimeout(() => setLeaving(true), 900)
    const b = setTimeout(onDone, 1200)
    return () => {
      clearTimeout(a)
      clearTimeout(b)
    }
  }, [onDone])
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-midnight transition-opacity duration-300"
      style={{ opacity: leaving ? 0 : 1 }}
    >
      <div
        aria-hidden
        className="absolute size-72 rounded-full opacity-30 blur-3xl"
        style={{ background: 'radial-gradient(circle, var(--color-rose), transparent 70%)' }}
      />
      <Logo variant="mist" className="relative w-40 animate-rise" />
    </div>
  )
}
