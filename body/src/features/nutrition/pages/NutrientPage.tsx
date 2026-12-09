import { Link, useNavigate, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChefHat, ChevronLeft, Flame } from 'lucide-react'
import { Card, IconButton, ProgressBar } from '@/components/ui'
import { db } from '@/db/db'
import { useProfile, useSettings } from '@/db/repo'
import { SLOTS, SLOT_LABEL } from '@/lib/calc/food'
import { NUTRIENT_INFO, TILE_KEYS, goalFor, nutrientBreakdown, type TileKey } from '@/lib/calc/nutrients'
import { fmtDec } from '@/lib/format'
import { cn } from '@/lib/cn'
import { foodImage, useDayLogs } from '../store'
import { dayLabel, useDaySlot } from '../nav'
import { Thumb } from '../components/FoodSearch'
import { NUTRIENT_ICON } from '../components/NutrientTiles'
import { amountLabel } from './DayPage'

// Eén decimaal, zodat totaal + rest optelt tot het doel
const g = (v: number) => fmtDec(Math.round(v * 10) / 10)

/** Per voedingsstof: hoeveel er in elke maaltijd en elk product zat */
export function NutrientPage() {
  const nav = useNavigate()
  const { key: raw } = useParams()
  const key = (TILE_KEYS as string[]).includes(raw ?? '') ? (raw as TileKey) : 'protein'
  const { day } = useDaySlot()
  const profile = useProfile()
  const settings = useSettings()
  const logs = useDayLogs(day)
  const images = useLiveQuery(async () => {
    const ids = [...new Set((logs ?? []).map((l) => l.refId).filter((x): x is string => !!x))]
    const [foods, recipes] = await Promise.all([db.foods.bulkGet(ids), db.recipes.bulkGet(ids)])
    const m = new Map<string, string>()
    foods.forEach((f) => f && foodImage(f) && m.set(f.id, foodImage(f)!))
    recipes.forEach((r) => r?.photo && m.set(r.id, r.photo))
    return m
  }, [logs])

  if (!profile || !logs) return null
  const info = NUTRIENT_INFO[key]
  const goal = goalFor(key, profile.targets, profile.sex, settings.nutrientGoals)
  const { perSlot, total, unknown } = nutrientBreakdown(logs, key, SLOTS)
  const rest = goal - total
  const restText = rest >= 0 ? (info.kind === 'max' ? 'ruimte' : 'nog te gaan') : 'te veel'
  const maxItem = Math.max(0, ...perSlot.flatMap((s) => s.items.map((i) => i.value ?? 0)))

  return (
    <div className="space-y-sm pb-lg">
      <header className="flex items-center gap-xs pb-xs pt-lg">
        <IconButton label="Terug" onClick={() => nav(-1)}>
          <ChevronLeft />
        </IconButton>
        <div className="min-w-0 flex-1">
          <h1 className="text-heading">{info.label}</h1>
          <p className="text-caption text-muted first-letter:uppercase">{dayLabel(day)}</p>
        </div>
        <span className="text-blush [&_svg]:size-6">{NUTRIENT_ICON[key]}</span>
      </header>

      {/* Wissel snel van voedingsstof */}
      <div className="-mx-md flex gap-xs overflow-x-auto px-md pb-1 [scrollbar-width:none]" role="tablist" aria-label="Voedingsstof">
        {TILE_KEYS.map((k) => (
          <Link
            key={k}
            replace
            role="tab"
            aria-selected={k === key}
            to={`/voeding/stof/${k}?dag=${day}`}
            className={cn('flex min-h-11 shrink-0 items-center rounded-pill px-md text-caption font-semibold', k === key ? 'bg-rose text-white' : 'glass text-muted')}
          >
            {NUTRIENT_INFO[k].label}
          </Link>
        ))}
      </div>

      <Card delay={0}>
        <p className="text-body">
          <span className="text-title font-bold tabular-nums">{g(total)}</span> g
          <span className="text-muted">
            {' '}
            van {info.kind === 'max' ? 'max ' : ''}
            {g(goal)} g
          </span>
        </p>
        <ProgressBar value={goal > 0 ? total / goal : 0} className="my-sm" label={info.label} />
        <p className={cn('text-caption', rest < 0 ? 'text-blush' : 'text-muted')}>
          <b className="tabular-nums text-mist">{g(Math.abs(rest))} g</b> {restText}
        </p>
        {/* Verdeling over de maaltijden */}
        {total > 0 && (
          <div className="mt-sm grid grid-cols-4 gap-xs border-t border-line pt-sm text-center">
            {perSlot.map((s) => (
              <div key={s.slot}>
                <p className="text-body font-semibold tabular-nums">{g(s.total)} g</p>
                <p className="text-[11px] text-muted">{SLOT_LABEL[s.slot]}</p>
              </div>
            ))}
          </div>
        )}
      </Card>

      {logs.length === 0 && (
        <Card>
          <p className="text-body text-muted">Je hebt op deze dag nog niets gegeten of gedronken toegevoegd.</p>
        </Card>
      )}

      {perSlot
        .filter((s) => s.items.length > 0)
        .map((s, si) => (
          <section key={s.slot} className="animate-rise pt-xs" style={{ animationDelay: `${60 + si * 30}ms` }}>
            <div className="flex items-baseline justify-between px-xs">
              <h2 className="text-body font-semibold">{SLOT_LABEL[s.slot]}</h2>
              <p className="text-caption">
                <span className="font-semibold tabular-nums text-rose">{g(s.total)} g</span>
                {total > 0 && <span className="text-muted"> · {Math.round((s.total / total) * 100)}%</span>}
              </p>
            </div>
            <div className="glass mt-xs overflow-hidden rounded-card">
              {s.items.map(({ log: l, value }) => (
                <div key={l.id} className="flex min-h-14 items-center gap-sm border-b border-line px-md py-xs last:border-b-0">
                  <Thumb size={40} src={l.refId ? images?.get(l.refId) : undefined} icon={l.kind === 'recipe' ? <ChefHat /> : l.kind === 'quick' ? <Flame /> : undefined} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-body">{l.name}</p>
                    <p className="text-caption text-muted">{amountLabel(l)}</p>
                    {value != null && maxItem > 0 && <ProgressBar value={value / maxItem} height={4} className="mt-1" label={`${info.label} in ${l.name}`} />}
                  </div>
                  <span className={cn('shrink-0 text-right tabular-nums', value == null ? 'text-caption text-faint' : 'text-body font-semibold')}>
                    {value == null ? 'onbekend' : `${g(value)} g`}
                  </span>
                </div>
              ))}
            </div>
          </section>
        ))}

      {unknown > 0 && (
        <p className="px-xs text-caption text-muted">
          Bij {unknown} {unknown === 1 ? 'item' : 'items'} staat niet hoeveel {info.label.toLowerCase()} erin zit. Die tellen niet mee in het totaal.
        </p>
      )}
    </div>
  )
}
