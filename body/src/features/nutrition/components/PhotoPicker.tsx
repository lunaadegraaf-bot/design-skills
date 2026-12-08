import { useRef, useState } from 'react'
import { Camera, Loader2, Trash2 } from 'lucide-react'
import { ActionSheet, toast } from '@/components/ui'
import { photoToDataUrl } from '@/lib/image'
import { cn } from '@/lib/cn'

/**
 * Foto van een product of maaltijd. Tik om een foto te maken of te kiezen;
 * de foto wordt verkleind en lokaal bewaard.
 */
export function PhotoPicker({
  value,
  onChange,
  size = 96,
  label = 'Foto',
  fallback,
}: {
  value?: string
  onChange: (dataUrl: string | undefined) => void | Promise<void>
  size?: number
  label?: string
  /** Afbeelding die getoond wordt als er geen eigen foto is (bijv. die van Open Food Facts) */
  fallback?: React.ReactNode
}) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [menu, setMenu] = useState(false)

  const open = () => (value ? setMenu(true) : fileRef.current?.click())

  return (
    <>
      <button
        type="button"
        onClick={open}
        aria-label={value ? `${label} wijzigen` : `${label} toevoegen`}
        className="relative shrink-0 rounded-2xl transition-transform active:scale-95"
        style={{ width: size, height: size }}
      >
        <span className="grid size-full place-items-center overflow-hidden rounded-2xl border border-line bg-white/[0.06] text-blush">
          {busy ? (
            <Loader2 className="size-6 animate-spin" />
          ) : value ? (
            <img src={value} alt="" className="size-full object-cover" />
          ) : (
            (fallback ?? (
              <span className="flex flex-col items-center gap-1 text-[11px] text-muted">
                <Camera className="size-6 text-blush" />
                Foto
              </span>
            ))
          )}
        </span>
        <span className={cn('absolute -bottom-1 -right-1 grid size-7 place-items-center rounded-full border border-line bg-rose-glow text-mist shadow-glow', busy && 'hidden')}>
          <Camera className="size-3.5" />
        </span>
      </button>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (!file) return
          setBusy(true)
          try {
            await onChange(await photoToDataUrl(file))
          } catch {
            toast('Deze foto kon niet worden geladen. Probeer een andere.')
          } finally {
            setBusy(false)
          }
        }}
      />
      <ActionSheet
        open={menu}
        onClose={() => setMenu(false)}
        title={label}
        actions={[
          { label: 'Andere foto kiezen', icon: <Camera />, onSelect: () => fileRef.current?.click() },
          { label: 'Foto verwijderen', icon: <Trash2 />, danger: true, onSelect: () => void onChange(undefined) },
        ]}
      />
    </>
  )
}
