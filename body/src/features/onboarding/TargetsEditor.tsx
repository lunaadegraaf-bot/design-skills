import { NumberInput } from '@/components/ui'
import type { Targets } from '@/db/types'
import { kcalFromMacros } from '@/lib/calc/nutrition'
import { formatNumber, parseNum } from '@/lib/format'

/** Bewerkt het caloriedoel en de macro's, met controle of ze bij elkaar passen */
export function TargetsEditor({ value, onChange }: { value: Targets; onChange: (t: Targets) => void }) {
  const field = (key: keyof Targets) => ({
    value: String(value[key]),
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => onChange({ ...value, [key]: Math.max(0, Math.round(parseNum(e.target.value) ?? 0)) }),
    decimal: false,
  })
  const macroKcal = kcalFromMacros(value.proteinG, value.carbsG, value.fatG)
  const diff = macroKcal - value.kcal
  return (
    <div className="glass space-y-sm rounded-card p-md">
      <NumberInput label="Calorieën per dag" suffix="kcal" {...field('kcal')} />
      <div className="grid grid-cols-3 gap-xs">
        <NumberInput label="Eiwit" suffix="g" {...field('proteinG')} />
        <NumberInput label="Koolhydr." suffix="g" {...field('carbsG')} />
        <NumberInput label="Vet" suffix="g" {...field('fatG')} />
      </div>
      <p className={Math.abs(diff) > 50 ? 'text-caption text-blush' : 'text-caption text-muted'}>
        Macro's samen: {formatNumber(macroKcal)} kcal
        {Math.abs(diff) > 50 && ` (${diff > 0 ? '+' : ''}${formatNumber(diff)} t.o.v. je doel)`}
      </p>
    </div>
  )
}
