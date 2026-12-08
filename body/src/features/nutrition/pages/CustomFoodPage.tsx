import { useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'
import { Button, Card, IconButton, Input, NumberInput, toast } from '@/components/ui'
import { db } from '@/db/db'
import type { Nutrients } from '@/db/types'
import { fmtDec, parseNum } from '@/lib/format'
import { saveCustomFood } from '../store'
import { qs, useDaySlot } from '../nav'
import { PhotoPicker } from '../components/PhotoPicker'

type Fields = Record<keyof Nutrients, string>
const EMPTY: Fields = { kcal: '', protein: '', carbs: '', sugars: '', fat: '', saturatedFat: '', fiber: '', salt: '' }

/** Eigen product aanmaken of bewerken (waarden per 100 g) */
export function CustomFoodPage() {
  const { id = 'nieuw' } = useParams()
  const isNew = id === 'nieuw'
  const foodId = decodeURIComponent(id)
  const [sp] = useSearchParams()
  const { day, slot } = useDaySlot()
  const nav = useNavigate()
  const [name, setName] = useState('')
  const [brand, setBrand] = useState('')
  const [barcode, setBarcode] = useState(sp.get('barcode') ?? '')
  const [serving, setServing] = useState('')
  const [f, setF] = useState<Fields>(EMPTY)
  const [photo, setPhoto] = useState<string>()

  useEffect(() => {
    if (isNew) return
    void db.foods.get(foodId).then((food) => {
      if (!food) return
      setName(food.name)
      setBrand(food.brand ?? '')
      setBarcode(food.barcode ?? '')
      setServing(fmtDec(food.servingG))
      setPhoto(food.photo)
      setF(Object.fromEntries(Object.keys(EMPTY).map((k) => [k, fmtDec(food.per100[k as keyof Nutrients])])) as Fields)
    })
  }, [isNew, foodId])

  const v = (k: keyof Nutrients) => parseNum(f[k])
  const ok = name.trim() && v('kcal') != null
  const field = (k: keyof Nutrients, label: string, suffix = 'g') => (
    <NumberInput key={k} label={label} suffix={suffix} value={f[k]} onChange={(e) => setF((s) => ({ ...s, [k]: e.target.value }))} />
  )

  return (
    <form
      className="space-y-sm pb-lg"
      onSubmit={async (e) => {
        e.preventDefault()
        if (!ok) return
        const servingG = parseNum(serving)
        const newId = await saveCustomFood({
          id: isNew ? undefined : foodId,
          name: name.trim(),
          brand: brand.trim() || undefined,
          barcode: barcode.replace(/\D/g, '') || undefined,
          servingG: servingG && servingG > 0 ? servingG : undefined,
          servingLabel: servingG ? `${fmtDec(servingG)} g` : undefined,
          photo,
          per100: {
            kcal: v('kcal') ?? 0,
            protein: v('protein') ?? 0,
            carbs: v('carbs') ?? 0,
            fat: v('fat') ?? 0,
            sugars: v('sugars') ?? undefined,
            saturatedFat: v('saturatedFat') ?? undefined,
            fiber: v('fiber') ?? undefined,
            salt: v('salt') ?? undefined,
          },
        })
        toast('Product opgeslagen')
        nav(`/voeding/product/${encodeURIComponent(newId)}${qs(day, slot)}`, { replace: true })
      }}
    >
      <header className="flex items-center gap-xs pb-xs pt-lg">
        <IconButton label="Terug" onClick={() => nav(-1)}>
          <ChevronLeft />
        </IconButton>
        <h1 className="flex-1 text-title">{isNew ? 'Eigen product' : 'Product bewerken'}</h1>
        <Button size="sm" type="submit" disabled={!ok}>
          Opslaan
        </Button>
      </header>
      <div className="flex items-end gap-sm">
        <PhotoPicker value={photo} onChange={setPhoto} size={84} label="Productfoto" />
        <div className="min-w-0 flex-1">
          <Input label="Naam" placeholder="Bijv. Zelfgebakken granola" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-sm">
        <Input label="Merk (optioneel)" value={brand} onChange={(e) => setBrand(e.target.value)} />
        <NumberInput label="Portie (optioneel)" suffix="g" value={serving} onChange={(e) => setServing(e.target.value)} />
      </div>
      <NumberInput label="Barcode (optioneel)" decimal={false} value={barcode} onChange={(e) => setBarcode(e.target.value)} />
      <Card>
        <p className="mb-sm text-caption font-semibold text-muted">Voedingswaarden per 100 g</p>
        <div className="grid grid-cols-2 gap-sm">
          {field('kcal', 'Energie', 'kcal')}
          {field('protein', 'Eiwit')}
          {field('carbs', 'Koolhydraten')}
          {field('sugars', 'waarvan suikers')}
          {field('fat', 'Vet')}
          {field('saturatedFat', 'waarvan verzadigd')}
          {field('fiber', 'Vezels')}
          {field('salt', 'Zout')}
        </div>
      </Card>
    </form>
  )
}
