import { useEffect, useRef, useState } from 'react'
import { Camera, Keyboard } from 'lucide-react'
import { Button, FullScreen, NumberInput } from '@/components/ui'

type Detector = { detect: (src: HTMLVideoElement) => Promise<{ rawValue: string }[]> }
type DetectorCtor = { new (opts: { formats: string[] }): Detector; getSupportedFormats?: () => Promise<string[]> }

const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e']

/**
 * Scant EAN/UPC-barcodes met de camera.
 * Gebruikt de native BarcodeDetector waar die bestaat (Chrome/Android), anders ZXing (Safari op iPhone).
 */
export function BarcodeScanner({ open, onClose, onResult }: { open: boolean; onClose: () => void; onResult: (code: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [error, setError] = useState<string>()
  const [manual, setManual] = useState(false)
  const [code, setCode] = useState('')

  useEffect(() => {
    if (!open || manual) return
    setError(undefined)
    let stopped = false
    let stream: MediaStream | undefined
    let zxingControls: { stop: () => void } | undefined
    let raf = 0

    const done = (value: string) => {
      if (stopped) return
      stopped = true
      navigator.vibrate?.(30)
      onResult(value)
    }

    async function start() {
      const video = videoRef.current
      if (!video) return
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
        setError('De camera werkt alleen via een beveiligde (https) verbinding.')
        setManual(true)
        return
      }
      const Native = (window as unknown as { BarcodeDetector?: DetectorCtor }).BarcodeDetector
      let native: Detector | undefined
      if (Native) {
        try {
          const supported = (await Native.getSupportedFormats?.()) ?? FORMATS
          if (FORMATS.some((f) => supported.includes(f))) native = new Native({ formats: FORMATS.filter((f) => supported.includes(f)) })
        } catch {
          native = undefined
        }
      }
      try {
        if (native) {
          stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false })
          if (stopped) return stream.getTracks().forEach((t) => t.stop())
          video.srcObject = stream
          await video.play()
          let last = 0
          const tick = async (t: number) => {
            if (stopped) return
            if (t - last > 200 && video.readyState >= 2) {
              last = t
              try {
                const found = await native!.detect(video)
                const hit = found.find((b) => /^\d{8,14}$/.test(b.rawValue))
                if (hit) return done(hit.rawValue)
              } catch {
                /* volgende frame */
              }
            }
            raf = requestAnimationFrame(tick)
          }
          raf = requestAnimationFrame(tick)
        } else {
          const [{ BrowserMultiFormatReader }, { DecodeHintType, BarcodeFormat }] = await Promise.all([import('@zxing/browser'), import('@zxing/library')])
          const hints = new Map()
          hints.set(DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.UPC_E])
          const reader = new BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 150 })
          if (stopped) return
          zxingControls = await reader.decodeFromConstraints({ video: { facingMode: 'environment' }, audio: false }, video, (result) => {
            if (result) done(result.getText())
          })
          if (stopped) zxingControls.stop()
        }
      } catch (e) {
        const name = (e as Error).name
        setError(
          name === 'NotAllowedError'
            ? 'Geen toegang tot de camera. Sta cameratoegang toe in de instellingen van je browser, of typ de barcode in.'
            : name === 'NotFoundError'
              ? 'Geen camera gevonden. Typ de barcode in.'
              : 'De camera kon niet starten. Typ de barcode in.',
        )
        setManual(true)
      }
    }
    void start()
    return () => {
      stopped = true
      cancelAnimationFrame(raf)
      zxingControls?.stop()
      stream?.getTracks().forEach((t) => t.stop())
      const v = videoRef.current
      if (v?.srcObject) (v.srcObject as MediaStream).getTracks().forEach((t) => t.stop())
    }
  }, [open, manual, onResult])

  useEffect(() => {
    if (!open) {
      setManual(false)
      setCode('')
      setError(undefined)
    }
  }, [open])

  return (
    <FullScreen open={open} onClose={onClose} title="Barcode scannen">
      {!manual ? (
        <div className="space-y-sm">
          <div className="relative aspect-[3/4] overflow-hidden rounded-card border border-line bg-black">
            <video ref={videoRef} className="size-full object-cover" playsInline muted autoPlay />
            <div className="pointer-events-none absolute inset-0 grid place-items-center">
              <div className="h-32 w-4/5 rounded-2xl border-2 border-rose shadow-[0_0_0_9999px_rgb(9_8_13/0.45),0_0_24px_rgb(240_85_168/0.6)]" />
            </div>
            <div className="pointer-events-none absolute inset-x-0 bottom-sm text-center text-caption text-mist/80">Houd de barcode binnen het kader</div>
          </div>
          <Button variant="ghost" block onClick={() => setManual(true)}>
            <Keyboard /> Barcode intypen
          </Button>
        </div>
      ) : (
        <form
          className="space-y-sm pt-sm"
          onSubmit={(e) => {
            e.preventDefault()
            const c = code.replace(/\D/g, '')
            if (c.length >= 8) onResult(c)
          }}
        >
          {error && <p className="rounded-2xl border border-blush/30 bg-rose/10 p-sm text-caption text-blush">{error}</p>}
          <NumberInput label="Barcode (EAN)" decimal={false} placeholder="8710000000000" value={code} onChange={(e) => setCode(e.target.value)} autoFocus />
          <Button type="submit" block disabled={code.replace(/\D/g, '').length < 8}>
            Zoeken
          </Button>
          {!error && (
            <Button variant="ghost" block onClick={() => setManual(false)}>
              <Camera /> Terug naar camera
            </Button>
          )}
        </form>
      )}
    </FullScreen>
  )
}
