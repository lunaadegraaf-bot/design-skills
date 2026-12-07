import { useEffect, useRef, useState } from 'react'
import { CloudOff, Wifi } from 'lucide-react'
import { useOnline } from '@/lib/hooks/useOnline'
import { cn } from '@/lib/cn'

/**
 * Klein label bovenin zolang je offline bent. Alles werkt dan gewoon,
 * behalve zoeken in Open Food Facts. Bij terugkomst kort "Weer online".
 */
export function OfflineBanner() {
  const online = useOnline()
  const [back, setBack] = useState(false)
  const was = useRef(online)
  useEffect(() => {
    if (online && !was.current) {
      setBack(true)
      const t = setTimeout(() => setBack(false), 2500)
      was.current = online
      return () => clearTimeout(t)
    }
    was.current = online
  }, [online])
  if (online && !back) return null
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[70] flex justify-center pt-[max(env(safe-area-inset-top),8px)]" role="status" aria-live="polite">
      <span
        className={cn(
          'glass flex animate-rise items-center gap-1.5 rounded-pill px-sm py-1 text-[12px] font-medium shadow-glow',
          online ? 'text-blush' : 'text-mist',
        )}
      >
        {online ? <Wifi className="size-3.5" /> : <CloudOff className="size-3.5 text-blush" />}
        {online ? 'Weer online' : 'Offline · alles werkt, behalve voeding zoeken'}
      </span>
    </div>
  )
}
