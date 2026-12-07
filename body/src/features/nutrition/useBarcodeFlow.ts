import { useCallback, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from '@/components/ui'
import type { MealSlot } from '@/db/types'
import { fetchByBarcode, OffError } from './off'
import { cacheFood, findFoodByBarcode } from './store'
import { qs } from './nav'

/** Scannen → lokaal of in Open Food Facts opzoeken → productdetail of "eigen product maken" */
export function useBarcodeFlow(day: string, slot: MealSlot) {
  const nav = useNavigate()
  const [scanning, setScanning] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notFound, setNotFound] = useState<string | null>(null)

  const onResult = useCallback(
    async (code: string) => {
      setScanning(false)
      setBusy(true)
      try {
        const local = await findFoodByBarcode(code)
        const food = local ?? (await fetchByBarcode(code))
        if (food) {
          if (!local) await cacheFood(food)
          nav(`/voeding/product/${encodeURIComponent(food.id)}${qs(day, slot)}`)
        } else setNotFound(code)
      } catch (e) {
        toast(e instanceof OffError ? e.message : 'Er ging iets mis bij het opzoeken.')
        if (e instanceof OffError && e.kind === 'offline') setNotFound(code)
      } finally {
        setBusy(false)
      }
    },
    [day, slot, nav],
  )

  return { scanning, setScanning, busy, notFound, setNotFound, onResult }
}
