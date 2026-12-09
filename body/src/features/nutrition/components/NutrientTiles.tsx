import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Candy, Check, Droplet, Droplets, Leaf, Sparkle, Sprout, Wheat } from 'lucide-react'
import { Button, Card, NumberInput, ProgressRing, Sheet, toast } from '@/components/ui'
import { updateSettings, useLoadedSettings, useProfile, useSettings } from '@/db/repo'
import type { Nutrients, Profile, Settings } from '@/db/types'
import { r1 } from '@/lib/calc/food'
import {
  EXTRA_KEYS,
  MAX_TILES,
  NUTRIENT_INFO,
  TILE_KEYS,
  amountOf,
  defaultExtraGoal,
  goalFor,
  normalizeTiles,
  tileSpans,
  type ExtraKey,
  type TileKey,
} from '@/lib/calc/nutrients'
import { fmtDec, parseNum } from '@/lib/format'
import { cn } from '@/lib/cn'

export const NUTRIENT_ICON: Record<TileKey, ReactNode> = {
  carbs: <Wheat />,
  protein: <Droplet />,
  fat: <Leaf />,
  fiber: <Sprout />,
  sugars: <Candy />,
  saturatedFat: <Droplets />,
  salt: <Sparkle />,
}

const TONES = ['rose', 'blush', 'lilac'] as const
// Volledige klassen, zodat Tailwind ze vindt
const SPAN: Record<number, string> = { 2: 'col-span-2', 3: 'col-span-3', 6: 'col-span-6' }

/** De gekozen kopjes met hun doelen, voor het dagoverzicht en Home */
export function useNutrientTiles() {
  const profile = useProfile()
  const settings = useSettings()
  if (!profile) return []
  return normalizeTiles(settings.nutrientTiles).map((key, i) => ({
    key,
    ...NUTRIENT_INFO[key],
    goal: goalFor(key, profile.targets, profile.sex, settings.nutrientGoals),
    tone: TONES[i % TONES.length],
    icon: NUTRIENT_ICON[key],
  }))
}

const g = (v: number) => fmtDec(r1(v))

/** Ringen per voedingsstof; past zich aan het aantal kopjes aan (1 t/m 6) */
export function NutrientTiles({ total, day }: { total: Nutrients; day?: string }) {
  const tiles = useNutrientTiles()
  const spans = tileSpans(tiles.length)
  return (
    <div className="grid grid-cols-6 gap-xs">
      {tiles.map((m, i) => {
        const eaten = amountOf(total, m.key)
        const pct = m.goal > 0 ? eaten / m.goal : 0
        const rest = m.goal - eaten
        const restText = rest >= 0 ? (m.kind === 'max' ? 'ruimte' : 'over') : 'te veel'
        const wide = spans[i] >= 3
        const half = spans[i] === 3
        const ring = (size: number, stroke: number) => (
          <ProgressRing value={pct} size={size} stroke={stroke} tone={m.tone} label={m.label}>
            <span className={cn('text-blush', size >= 70 ? 'text-title' : 'text-body font-semibold')}>
              {Math.round(pct * 100)}
              <sup className="text-[10px]">%</sup>
            </span>
          </ProgressRing>
        )
        const card = (
          <Card key={m.key} delay={40 + i * 30} className={cn(day ? 'h-full transition-transform group-active:scale-[0.97]' : SPAN[spans[i]], '!p-sm', wide ? 'flex items-center gap-sm' : 'flex flex-col items-center gap-xs')}>
            {wide ? (
              <>
                {half ? ring(52, 6) : ring(64, 7)}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1 text-[11px] text-muted">
                    <span className="truncate">{half ? m.short : m.label}</span>
                    <span className="shrink-0 text-blush [&_svg]:size-3.5">{m.icon}</span>
                  </div>
                  <p className={cn('whitespace-nowrap font-semibold tabular-nums', half ? 'text-caption' : 'text-body')}>
                    {g(eaten)}
                    <span className="font-normal text-muted">
                      {' '}
                      / {m.kind === 'max' && !half ? 'max ' : ''}
                      {g(m.goal)} g
                    </span>
                  </p>
                  <p className={cn('whitespace-nowrap text-caption', rest < 0 ? 'text-blush' : 'text-muted')}>
                    <b className="tabular-nums text-mist">{g(Math.abs(rest))}</b> g {restText}
                  </p>
                </div>
              </>
            ) : (
              <>
                <div className="flex w-full items-center justify-between gap-1 text-[11px] text-muted">
                  <span className="truncate">{tiles.length > 3 ? m.short : m.label}</span>
                  <span className="shrink-0 text-blush [&_svg]:size-3.5">{m.icon}</span>
                </div>
                {ring(72, 7)}
                <span className={cn('whitespace-nowrap text-caption', rest < 0 && 'text-blush')}>
                  <b className="tabular-nums">{g(Math.abs(rest))}</b>
                  <span className="text-muted">g {restText}</span>
                </span>
              </>
            )}
          </Card>
        )
        return day ? (
          <Link key={m.key} to={`/voeding/stof/${m.key}?dag=${day}`} aria-label={`${m.label}: per product bekijken`} className={cn(SPAN[spans[i]], 'group block rounded-card')}>
            {card}
          </Link>
        ) : (
          card
        )
      })}
    </div>
  )
}

/** Onderblad om de kopjes te kiezen en doelen voor de extra voedingsstoffen in te stellen */
export function NutrientTilesSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Kopjes kiezen">
      {open && <TilesForm onClose={onClose} />}
    </Sheet>
  )
}

function TilesForm({ onClose }: { onClose: () => void }) {
  const profile = useProfile()
  const settings = useLoadedSettings()
  // Pas tonen als de instellingen geladen zijn, anders start het formulier met de standaardkeuze
  if (!profile || !settings) return null
  return <TilesFormInner profile={profile} settings={settings} onClose={onClose} />
}

function TilesFormInner({ profile, settings, onClose }: { profile: Profile; settings: Settings; onClose: () => void }) {
  const [sel, setSel] = useState<TileKey[]>(() => normalizeTiles(settings.nutrientTiles))
  const [goals, setGoals] = useState<Record<ExtraKey, string>>(() =>
    Object.fromEntries(EXTRA_KEYS.map((k) => [k, settings.nutrientGoals?.[k] != null ? fmtDec(settings.nutrientGoals[k]) : ''])) as Record<ExtraKey, string>,
  )
  const full = sel.length >= MAX_TILES

  const toggle = (k: TileKey) =>
    setSel((s) => {
      if (s.includes(k)) return s.length > 1 ? s.filter((x) => x !== k) : s
      return s.length < MAX_TILES ? [...s, k] : s
    })

  return (
    <form
      className="space-y-sm"
      onSubmit={async (e) => {
        e.preventDefault()
        const nutrientGoals: Partial<Record<ExtraKey, number>> = {}
        for (const k of EXTRA_KEYS) {
          const v = parseNum(goals[k])
          if (v != null && v > 0) nutrientGoals[k] = v
        }
        await updateSettings({ nutrientTiles: normalizeTiles(sel), nutrientGoals })
        toast('Kopjes opgeslagen')
        onClose()
      }}
    >
      <p className="text-caption text-muted">
        Kies 1 tot {MAX_TILES} voedingsstoffen. {full ? 'Je hebt het maximum gekozen.' : `Nog ${MAX_TILES - sel.length} te kiezen.`}
      </p>
      <ul className="glass max-h-[52dvh] overflow-y-auto rounded-card">
        {TILE_KEYS.map((k) => {
          const on = sel.includes(k)
          const info = NUTRIENT_INFO[k]
          const isExtra = (EXTRA_KEYS as TileKey[]).includes(k)
          const disabled = (!on && full) || (on && sel.length === 1)
          return (
            <li key={k} className="border-b border-line last:border-b-0">
              <button
                type="button"
                role="checkbox"
                aria-checked={on}
                aria-disabled={disabled}
                onClick={() => toggle(k)}
                className={cn('flex min-h-14 w-full items-center gap-sm px-md text-left active:bg-white/5', !on && full && 'opacity-40')}
              >
                <span className="text-blush [&_svg]:size-5">{NUTRIENT_ICON[k]}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-body">{info.label}</span>
                  <span className="block text-caption text-muted">
                    {isExtra
                      ? `${info.kind === 'max' ? 'Maximaal' : 'Doel'} ${fmtDec(goalFor(k, profile.targets, profile.sex, { [k]: parseNum(goals[k as ExtraKey]) ?? undefined }))} g per dag`
                      : `Doel ${fmtDec(goalFor(k, profile.targets, profile.sex))} g · aan te passen in Profiel`}
                  </span>
                </span>
                <span className={cn('grid size-6 shrink-0 place-items-center rounded-lg border transition-colors', on ? 'border-rose bg-rose-glow text-mist' : 'border-line')}>
                  {on && <Check className="size-4" strokeWidth={3} />}
                </span>
              </button>
              {on && isExtra && (
                <div className="px-md pb-sm">
                  <NumberInput
                    label={`${info.kind === 'max' ? 'Maximum' : 'Doel'} per dag`}
                    suffix="g"
                    placeholder={fmtDec(defaultExtraGoal(k as ExtraKey, profile.targets, profile.sex))}
                    value={goals[k as ExtraKey]}
                    onChange={(e) => setGoals((s) => ({ ...s, [k]: e.target.value }))}
                  />
                </div>
              )}
            </li>
          )
        })}
      </ul>
      <p className="text-[11px] text-faint">
        Standaard: vezels 30 g (man 40 g), suikers en verzadigd vet elk hooguit 10% van je calorieën, zout hooguit 6 g. Laat een veld leeg voor de standaard. Producten zonder deze waarde tellen als 0.
      </p>
      <Button type="submit" block>
        Opslaan
      </Button>
    </form>
  )
}
