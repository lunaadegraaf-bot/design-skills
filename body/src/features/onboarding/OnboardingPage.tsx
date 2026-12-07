import { useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Activity,
  Armchair,
  Bike,
  ChevronLeft,
  Dumbbell,
  Footprints,
  HeartPulse,
  Medal,
  Scale,
  Sparkles,
  Sprout,
  TrendingDown,
  TrendingUp,
  Trophy,
  Zap,
} from 'lucide-react'
import { AmbientBackground } from '@/components/layout/AmbientBackground'
import { Button, ChoiceCard, IconButton, Input, Logo, NumberInput, ProgressBar, Segmented } from '@/components/ui'
import type { ActivityLevel, Experience, NutritionGoal, Profile, Sex, TrainingGoal } from '@/db/types'
import { saveProfile, updateSettings } from '@/db/repo'
import { computeTargets } from '@/lib/calc/nutrition'
import { dayKey, fmtDec, parseNum } from '@/lib/format'
import { saveBodyWeight } from '@/features/progress/store'
import { ACTIVITY, EXPERIENCE, NUTRITION_GOAL, RATES, TRAINING_GOAL } from '@/lib/labels'
import { cn } from '@/lib/cn'
import { TargetsEditor } from './TargetsEditor'

type Draft = {
  name: string
  sex?: Sex
  birthDate: string
  height: string
  weight: string
  nutritionGoal?: NutritionGoal
  targetWeight: string
  rate: number
  trainingGoal?: TrainingGoal
  experience?: Experience
  days?: number
  activity?: ActivityLevel
}

const STEPS = 9

export function OnboardingPage() {
  const nav = useNavigate()
  const [step, setStep] = useState(0)
  const [d, setD] = useState<Draft>({ name: '', birthDate: '', height: '', weight: '', targetWeight: '', rate: 0.5 })
  const set = (patch: Partial<Draft>) => setD((p) => ({ ...p, ...patch }))

  const heightCm = parseNum(d.height)
  const weightKg = parseNum(d.weight)

  const valid = [
    d.name.trim().length > 0,
    !!d.sex && /^\d{4}-\d{2}-\d{2}$/.test(d.birthDate) && ageOk(d.birthDate),
    heightCm != null && heightCm >= 120 && heightCm <= 230 && weightKg != null && weightKg >= 30 && weightKg <= 300,
    !!d.nutritionGoal && (d.targetWeight === '' || (parseNum(d.targetWeight) ?? 0) >= 30),
    !!d.trainingGoal,
    !!d.experience,
    !!d.days,
    !!d.activity,
    true,
  ][step]

  const calc = useMemo(() => {
    if (!d.sex || !d.activity || !d.nutritionGoal || heightCm == null || weightKg == null || !d.days) return null
    return computeTargets({
      sex: d.sex,
      birthDate: d.birthDate,
      heightCm,
      weightKg,
      activity: d.activity,
      trainingDaysPerWeek: d.days,
      nutritionGoal: d.nutritionGoal,
      ratePerWeekKg: d.rate,
    })
  }, [d, heightCm, weightKg])

  const [targets, setTargets] = useState(calc?.targets)
  // Herbereken zodra de samenvatting voor het eerst opent of invoer verandert
  const [calcKey, setCalcKey] = useState('')
  const key = JSON.stringify(calc?.targets)
  if (step === STEPS - 1 && calc && key !== calcKey) {
    setCalcKey(key)
    setTargets(calc.targets)
  }

  async function finish() {
    if (!calc || !targets || !d.sex || !d.nutritionGoal || !d.trainingGoal || !d.experience || !d.days || !d.activity) return
    const profile: Profile = {
      id: 'me',
      name: d.name.trim(),
      sex: d.sex,
      birthDate: d.birthDate,
      heightCm: heightCm!,
      weightKg: weightKg!,
      nutritionGoal: d.nutritionGoal,
      targetWeightKg: d.nutritionGoal !== 'onderhouden' ? (parseNum(d.targetWeight) ?? undefined) : undefined,
      ratePerWeekKg: d.nutritionGoal !== 'onderhouden' ? d.rate : undefined,
      trainingGoal: d.trainingGoal,
      experience: d.experience,
      trainingDaysPerWeek: d.days,
      activity: d.activity,
      targets,
      onboardedAt: Date.now(),
    }
    await saveProfile(profile)
    await updateSettings({})
    // Startgewicht als eerste meting, zodat Voortgang meteen een beginpunt heeft
    await saveBodyWeight(dayKey(), profile.weightKg)
    nav('/', { replace: true })
  }

  const next = () => (step < STEPS - 1 ? setStep(step + 1) : void finish())

  return (
    <div className="mx-auto flex min-h-dvh max-w-[480px] flex-col px-md pt-safe">
      <AmbientBackground />
      <div className="flex items-center gap-xs pt-sm">
        <IconButton label="Vorige stap" onClick={() => setStep(step - 1)} className={cn(step === 0 && 'invisible')}>
          <ChevronLeft />
        </IconButton>
        <ProgressBar value={(step + 1) / STEPS} className="flex-1" height={6} label="Voortgang onboarding" />
        <span className="w-11 text-right text-caption tabular-nums text-muted">
          {step + 1}/{STEPS}
        </span>
      </div>

      <form
        key={step}
        className="flex flex-1 animate-rise flex-col pb-[max(env(safe-area-inset-bottom),16px)]"
        onSubmit={(e) => {
          e.preventDefault()
          if (valid) next()
        }}
      >
        <div className="flex-1 space-y-sm pt-lg">
          {step === 0 && (
            <>
              <div className="flex justify-center py-lg">
                <Logo className="w-44" />
              </div>
              <Title title="Welkom bij body" text="Je training en voeding op één plek. Alles blijft op je eigen telefoon." />
              <Input
                label="Hoe mogen we je noemen?"
                placeholder="Je naam"
                autoComplete="given-name"
                value={d.name}
                onChange={(e) => set({ name: e.target.value })}
                autoFocus
              />
            </>
          )}

          {step === 1 && (
            <>
              <Title title="Over jou" text="Nodig om je energiebehoefte te berekenen." />
              <div role="radiogroup" className="grid grid-cols-2 gap-sm">
                {(['vrouw', 'man'] as Sex[]).map((s) => (
                  <button
                    key={s}
                    type="button"
                    role="radio"
                    aria-checked={d.sex === s}
                    onClick={() => set({ sex: s })}
                    className={cn(
                      'glass min-h-14 rounded-card text-body font-semibold transition-all active:scale-[0.98]',
                      d.sex === s && 'border-rose/70 text-rose shadow-glow-strong',
                    )}
                  >
                    {s === 'man' ? 'Man' : 'Vrouw'}
                  </button>
                ))}
              </div>
              <Input
                label="Geboortedatum"
                type="date"
                value={d.birthDate}
                max={new Date().toISOString().slice(0, 10)}
                onChange={(e) => set({ birthDate: e.target.value })}
                hint={d.birthDate && !ageOk(d.birthDate) ? 'body is bedoeld voor 16 tot 100 jaar.' : undefined}
              />
            </>
          )}

          {step === 2 && (
            <>
              <Title title="Lengte en gewicht" text="Je gewicht kun je later bijhouden bij Voortgang." />
              <NumberInput label="Lengte" suffix="cm" decimal={false} placeholder="170" value={d.height} onChange={(e) => set({ height: e.target.value })} autoFocus />
              <NumberInput label="Huidig gewicht" suffix="kg" placeholder="70" value={d.weight} onChange={(e) => set({ weight: e.target.value })} />
            </>
          )}

          {step === 3 && (
            <>
              <Title title="Je voedingsdoel" />
              <Choices
                value={d.nutritionGoal}
                onChange={(v) => set({ nutritionGoal: v })}
                options={NUTRITION_GOAL}
                icons={{ afvallen: <TrendingDown />, onderhouden: <Scale />, aankomen: <TrendingUp /> }}
              />
              {d.nutritionGoal && d.nutritionGoal !== 'onderhouden' && (
                <div className="animate-rise space-y-sm pt-xs">
                  <div>
                    <span className="mb-xs block text-caption text-muted">Tempo per week</span>
                    <Segmented
                      value={String(d.rate)}
                      onChange={(v) => set({ rate: Number(v) })}
                      options={RATES.map((r) => ({ value: String(r), label: `${fmtDec(r)} kg` }))}
                    />
                  </div>
                  <NumberInput
                    label="Streefgewicht (optioneel)"
                    suffix="kg"
                    placeholder={weightKg ? fmtDec(Math.round(weightKg + (d.nutritionGoal === 'afvallen' ? -5 : 5))) : ''}
                    value={d.targetWeight}
                    onChange={(e) => set({ targetWeight: e.target.value })}
                  />
                </div>
              )}
            </>
          )}

          {step === 4 && (
            <>
              <Title title="Je trainingsdoel" />
              <Choices
                value={d.trainingGoal}
                onChange={(v) => set({ trainingGoal: v })}
                options={TRAINING_GOAL}
                icons={{ spiermassa: <Dumbbell />, kracht: <Trophy />, conditie: <HeartPulse />, fit: <Sparkles /> }}
              />
            </>
          )}

          {step === 5 && (
            <>
              <Title title="Je trainingservaring" />
              <Choices
                value={d.experience}
                onChange={(v) => set({ experience: v })}
                options={EXPERIENCE}
                icons={{ beginner: <Sprout />, gemiddeld: <Zap />, gevorderd: <Medal /> }}
              />
            </>
          )}

          {step === 6 && (
            <>
              <Title title="Hoeveel dagen per week train je?" text="Je weekdoel op het dashboard. Later aan te passen." />
              <div role="radiogroup" className="grid grid-cols-7 gap-xs">
                {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                  <button
                    key={n}
                    type="button"
                    role="radio"
                    aria-checked={d.days === n}
                    onClick={() => set({ days: n })}
                    className={cn(
                      'glass aspect-square min-h-11 rounded-2xl text-title transition-all active:scale-95',
                      d.days === n && 'border-rose/70 bg-rose-glow shadow-glow-strong',
                    )}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </>
          )}

          {step === 7 && (
            <>
              <Title title="Hoe actief ben je buiten het sporten?" />
              <Choices
                value={d.activity}
                onChange={(v) => set({ activity: v })}
                options={ACTIVITY}
                icons={{ zittend: <Armchair />, licht: <Footprints />, actief: <Bike />, 'zeer-actief': <Activity /> }}
              />
            </>
          )}

          {step === 8 && calc && targets && (
            <>
              <Title title={`Je voorstel, ${d.name.trim()}`} text="Berekend met de Mifflin-St Jeor-formule. Pas gerust aan." />
              <div className="grid grid-cols-2 gap-sm">
                <Stat label="Rustverbranding (BMR)" value={`${calc.bmr} kcal`} />
                <Stat label="Totaal per dag (TDEE)" value={`${calc.tdee} kcal`} />
              </div>
              <TargetsEditor value={targets} onChange={setTargets} />
            </>
          )}
        </div>

        <Button type="submit" size="lg" block disabled={!valid} className="mt-lg">
          {step === STEPS - 1 ? 'Start met body' : 'Volgende'}
        </Button>
      </form>
    </div>
  )
}

function ageOk(birthDate: string) {
  const y = Number(birthDate.slice(0, 4))
  const age = new Date().getFullYear() - y
  return age >= 16 && age <= 100
}

function Title({ title, text }: { title: string; text?: string }) {
  return (
    <div className="pb-xs">
      <h1 className="text-heading">{title}</h1>
      {text && <p className="mt-1 text-body text-muted">{text}</p>}
    </div>
  )
}

function Choices<T extends string>({
  value,
  onChange,
  options,
  icons,
}: {
  value?: T
  onChange: (v: T) => void
  options: Record<T, { label: string; text: string }>
  icons: Record<T, ReactNode>
}) {
  return (
    <div role="radiogroup" className="space-y-sm">
      {(Object.keys(options) as T[]).map((k) => (
        <ChoiceCard
          key={k}
          selected={value === k}
          onSelect={() => onChange(k)}
          title={options[k].label}
          text={options[k].text}
          icon={icons[k]}
        />
      ))}
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="glass rounded-card p-md">
      <p className="text-caption text-muted">{label}</p>
      <p className="text-title">{value}</p>
    </div>
  )
}
