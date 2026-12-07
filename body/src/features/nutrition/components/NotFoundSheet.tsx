import { useNavigate } from 'react-router-dom'
import { PackagePlus } from 'lucide-react'
import { Button, Sheet } from '@/components/ui'
import type { MealSlot } from '@/db/types'
import { qs } from '../nav'

/** Barcode niet gevonden: aanbieden om een eigen product te maken */
export function NotFoundSheet({ code, onClose, day, slot }: { code: string | null; onClose: () => void; day: string; slot: MealSlot }) {
  const nav = useNavigate()
  return (
    <Sheet open={!!code} onClose={onClose} title="Product niet gevonden">
      <p className="mb-sm text-body text-muted">
        Barcode <span className="font-semibold text-mist tabular-nums">{code}</span> staat niet in Open Food Facts. Maak het aan als eigen product; de barcode is al ingevuld.
      </p>
      <div className="grid grid-cols-2 gap-sm">
        <Button variant="secondary" onClick={onClose}>
          Annuleren
        </Button>
        <Button
          onClick={() => {
            onClose()
            nav(`/voeding/eigen/nieuw${qs(day, slot)}&barcode=${code}`)
          }}
        >
          <PackagePlus /> Aanmaken
        </Button>
      </div>
    </Sheet>
  )
}
