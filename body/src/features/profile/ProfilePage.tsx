import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  ChevronRight,
  Download,
  Palette,
  RefreshCw,
  Ruler,
  Target,
  Timer,
  Trash2,
  Upload,
  UserRound,
} from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button, Card, CardHeader, Input, NumberInput, Segmented, Sheet, toast } from '@/components/ui'
import type { ActivityLevel, Experience, NutritionGoal, Profile, Sex, Targets, TrainingGoal } from '@/db/types'
import { exportAll, importAll, updateProfile, updateSettings, useProfile, useSettings, wipeAll } from '@/db/repo'
import { computeTargets } from '@/lib/calc/nutrition'
import { dayKey, fmtDec, formatNumber, parseNum } from '@/lib/format'
import { ACTIVITY, EXPERIENCE, NUTRITION_GOAL, RATES, SEX_LABEL, TRAINING_GOAL } from '@/lib/labels'
import { TargetsEditor } from '../onboarding/TargetsEditor'
import { ExercisePicker } from '../training/components/ExercisePicker'
import { useExerciseMap } from '../training/store'

export function ProfilePage() {
  const profile = useProfile()
  if (!profile) return null
  return <ProfileContent profile={profile} />
}

function ProfileContent({ profile }: { profile: Profile }) {
  const settings = useSettings()
  const [sheet, setSheet] = useState<null | 'persoonlijk' | 'doelen' | 'dagdoelen' | 'wissen' | 'herberekenen'>(null)
  const close = () => setSheet(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const exMap = useExerciseMap()
  const [picking, setPicking] = useState(false)

  async function doExport() {
    const data = await exportAll()
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const name = `body-backup-${dayKey()}.json`
    const file = new File([blob], name, { type: 'application/json' })
    // Op de telefoon: deelmenu (opslaan in Bestanden, AirDrop …); anders gewoon downloaden
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: 'body-backup' })
        await updateSettings({ lastBackupAt: Date.now() })
        return
      } catch (e) {
        if ((e as Error).name === 'AbortError') return
      }
    }
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = name
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    await updateSettings({ lastBackupAt: Date.now() })
    toast('Backup gemaakt')
  }

  async function doImport(file: File) {
    try {
      const data = JSON.parse(await file.text())
      if (!confirm('Alle huidige data wordt vervangen door deze backup. Doorgaan?')) return
      await importAll(data)
      toast('Backup teruggezet')
    } catch (e) {
      alert(e instanceof SyntaxError ? 'Dit bestand is geen geldige JSON.' : (e as Error).message)
    }
  }

  const t = profile.targets

  return (
    <div className="space-y-sm">
      <PageHeader title={profile.name} subtitle="Profiel" />

      <Card delay={0}>
        <CardHeader title="Dagdoelen" icon={<Target />} action={<EditLink onClick={() => setSheet('dagdoelen')} />} />
        <p className="text-heading">
          {formatNumber(t.kcal)} <span className="text-body font-normal text-muted">kcal per dag</span>
        </p>
        <div className="mt-sm grid grid-cols-3 gap-xs text-center">
          <Macro label="Eiwit" g={t.proteinG} />
          <Macro label="Koolhydraten" g={t.carbsG} />
          <Macro label="Vet" g={t.fatG} />
        </div>
        <Button variant="ghost" size="sm" block className="mt-sm" onClick={() => setSheet('herberekenen')}>
          <RefreshCw /> Opnieuw berekenen
        </Button>
      </Card>

      <Card delay={40} padded={false}>
        <Row icon={<UserRound />} label="Persoonlijk" value={`${SEX_LABEL[profile.sex]} · ${profile.heightCm} cm · ${fmtDec(profile.weightKg)} kg`} onClick={() => setSheet('persoonlijk')} />
        <Row
          icon={<Ruler />}
          label="Doelen"
          value={`${NUTRITION_GOAL[profile.nutritionGoal].label} · ${TRAINING_GOAL[profile.trainingGoal].label} · ${profile.trainingDaysPerWeek}× p/w`}
          onClick={() => setSheet('doelen')}
        />
      </Card>

      <Card delay={80}>
        <CardHeader title="Training" icon={<Timer />} />
        <span className="mb-xs block text-caption text-muted">Standaard rusttijd</span>
        <Segmented
          value={String(settings.defaultRestSec)}
          onChange={(v) => void updateSettings({ defaultRestSec: Number(v) })}
          options={[60, 90, 120, 180].map((s) => ({ value: String(s), label: s < 120 ? `${s} s` : `${s / 60} min` }))}
        />
        <button type="button" onClick={() => setPicking(true)} className="mt-sm flex min-h-12 w-full items-center gap-sm text-left">
          <span className="min-w-0 flex-1">
            <span className="block text-caption text-muted">Oefening voor de krachtgrafiek op Home</span>
            <span className="block truncate text-body">{(settings.dashboardExerciseId && exMap.get(settings.dashboardExerciseId)?.name) || 'Automatisch (meest getraind)'}</span>
          </span>
          <ChevronRight className="size-5 text-muted" />
        </button>
        <ExercisePicker open={picking} single title="Oefening voor Home" onClose={() => setPicking(false)} onDone={(ids) => void updateSettings({ dashboardExerciseId: ids[0] })} />
      </Card>

      <Card delay={120}>
        <CardHeader title="Data en backup" icon={<Download />} />
        <p className="text-caption text-muted">Alles staat alleen op deze telefoon. Maak regelmatig een backup en bewaar hem bijvoorbeeld in iCloud Drive.</p>
        <BackupStatus lastBackupAt={settings.lastBackupAt} />
        <div className="grid grid-cols-2 gap-sm">
          <Button variant="secondary" onClick={() => void doExport()}>
            <Download /> Exporteren
          </Button>
          <Button variant="secondary" onClick={() => fileRef.current?.click()}>
            <Upload /> Importeren
          </Button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) void doImport(f)
            e.target.value = ''
          }}
        />
        <Button variant="ghost" block className="mt-sm !border-danger/40 !text-danger" onClick={() => setSheet('wissen')}>
          <Trash2 /> Alle data wissen
        </Button>
      </Card>

      <Link to="/componenten" className="block">
        <Button variant="ghost" size="sm" block>
          <Palette /> Componentenbibliotheek
        </Button>
      </Link>

      <Sheet open={sheet === 'dagdoelen'} onClose={close} title="Dagdoelen aanpassen">
        <TargetsForm initial={t} onSave={async (targets) => (await updateProfile({ targets }), close(), toast('Dagdoelen opgeslagen'))} />
      </Sheet>
      <Sheet open={sheet === 'herberekenen'} onClose={close} title="Doelen opnieuw berekenen">
        <Recalc profile={profile} onDone={close} />
      </Sheet>
      <Sheet open={sheet === 'persoonlijk'} onClose={close} title="Persoonlijke gegevens">
        <PersonalForm profile={profile} onDone={close} />
      </Sheet>
      <Sheet open={sheet === 'doelen'} onClose={close} title="Doelen">
        <GoalsForm profile={profile} onDone={close} />
      </Sheet>
      <Sheet open={sheet === 'wissen'} onClose={close} title="Alle data wissen?">
        <WipeForm onDone={close} />
      </Sheet>
    </div>
  )
}

const backupDate = new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'long', year: 'numeric' })

/** Laatste backup en of de browser de opslag als blijvend heeft gemarkeerd */
function BackupStatus({ lastBackupAt }: { lastBackupAt?: number }) {
  const [persisted, setPersisted] = useState<boolean | null>(null)
  useEffect(() => {
    void navigator.storage?.persisted?.().then(setPersisted)
  }, [])
  const days = lastBackupAt ? Math.floor((Date.now() - lastBackupAt) / 86_400_000) : null
  return (
    <ul className="my-sm space-y-1 text-caption">
      <li className="flex justify-between gap-sm">
        <span className="text-muted">Laatste backup</span>
        <span className={days == null || days > 14 ? 'text-blush' : ''}>
          {lastBackupAt ? `${backupDate.format(lastBackupAt)}${days === 0 ? ' (vandaag)' : ''}` : 'nog nooit'}
        </span>
      </li>
      {persisted != null && (
        <li className="flex justify-between gap-sm">
          <span className="text-muted">Opslag</span>
          <span>{persisted ? 'blijvend' : 'kan bij weinig ruimte worden opgeruimd'}</span>
        </li>
      )}
    </ul>
  )
}

function EditLink({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="-m-2 min-h-11 px-2 text-caption font-semibold text-rose">
      Aanpassen
    </button>
  )
}

function Macro({ label, g }: { label: string; g: number }) {
  return (
    <div className="rounded-2xl border border-line bg-white/[0.03] py-xs">
      <p className="text-title">{g} g</p>
      <p className="text-caption text-muted">{label}</p>
    </div>
  )
}

function Row({ icon, label, value, onClick }: { icon: ReactNode; label: string; value: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex min-h-16 w-full items-center gap-sm border-b border-line px-md py-sm text-left last:border-b-0 active:bg-white/5">
      <span className="text-blush [&_svg]:size-5">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-body font-semibold">{label}</span>
        <span className="block truncate text-caption text-muted">{value}</span>
      </span>
      <ChevronRight className="size-5 text-muted" />
    </button>
  )
}

function TargetsForm({ initial, onSave }: { initial: Targets; onSave: (t: Targets) => void }) {
  const [t, setT] = useState(initial)
  return (
    <form
      className="space-y-sm"
      onSubmit={(e) => {
        e.preventDefault()
        onSave(t)
      }}
    >
      <TargetsEditor value={t} onChange={setT} />
      <Button type="submit" block disabled={t.kcal < 800}>
        Opslaan
      </Button>
    </form>
  )
}

function Recalc({ profile, onDone }: { profile: Profile; onDone: () => void }) {
  const r = computeTargets({ ...profile, ratePerWeekKg: profile.ratePerWeekKg })
  const n = r.targets
  return (
    <div className="space-y-sm">
      <p className="text-body text-muted">Op basis van je huidige gegevens (BMR {r.bmr} kcal, TDEE {r.tdee} kcal):</p>
      <div className="glass rounded-card p-md">
        <p className="text-title">{formatNumber(n.kcal)} kcal</p>
        <p className="text-caption text-muted">
          Eiwit {n.proteinG} g · Koolhydraten {n.carbsG} g · Vet {n.fatG} g
        </p>
      </div>
      <Button
        block
        onClick={async () => {
          await updateProfile({ targets: n })
          toast('Nieuwe doelen ingesteld')
          onDone()
        }}
      >
        Deze doelen gebruiken
      </Button>
    </div>
  )
}

function PersonalForm({ profile, onDone }: { profile: Profile; onDone: () => void }) {
  const [name, setName] = useState(profile.name)
  const [sex, setSex] = useState<Sex>(profile.sex)
  const [birthDate, setBirthDate] = useState(profile.birthDate)
  const [height, setHeight] = useState(String(profile.heightCm))
  const [weight, setWeight] = useState(fmtDec(profile.weightKg))
  const h = parseNum(height)
  const w = parseNum(weight)
  const ok = name.trim() && h && h >= 120 && h <= 230 && w && w >= 30 && w <= 300 && birthDate
  return (
    <form
      className="space-y-sm"
      onSubmit={async (e) => {
        e.preventDefault()
        if (!ok) return
        await updateProfile({ name: name.trim(), sex, birthDate, heightCm: h!, weightKg: w! })
        toast('Gegevens opgeslagen. Tik op "Opnieuw berekenen" om je doelen bij te werken.')
        onDone()
      }}
    >
      <Input label="Naam" value={name} onChange={(e) => setName(e.target.value)} />
      <Segmented value={sex} onChange={setSex} options={[{ value: 'vrouw', label: 'Vrouw' }, { value: 'man', label: 'Man' }]} />
      <Input label="Geboortedatum" type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} />
      <div className="grid grid-cols-2 gap-sm">
        <NumberInput label="Lengte" suffix="cm" decimal={false} value={height} onChange={(e) => setHeight(e.target.value)} />
        <NumberInput label="Gewicht" suffix="kg" value={weight} onChange={(e) => setWeight(e.target.value)} />
      </div>
      <Button type="submit" block disabled={!ok}>
        Opslaan
      </Button>
    </form>
  )
}

function GoalsForm({ profile, onDone }: { profile: Profile; onDone: () => void }) {
  const [ng, setNg] = useState<NutritionGoal>(profile.nutritionGoal)
  const [rate, setRate] = useState(profile.ratePerWeekKg ?? 0.5)
  const [target, setTarget] = useState(fmtDec(profile.targetWeightKg))
  const [tg, setTg] = useState<TrainingGoal>(profile.trainingGoal)
  const [exp, setExp] = useState<Experience>(profile.experience)
  const [days, setDays] = useState(profile.trainingDaysPerWeek)
  const [act, setAct] = useState<ActivityLevel>(profile.activity)
  const select = 'glass min-h-12 w-full rounded-2xl px-md text-body outline-none'
  return (
    <form
      className="max-h-[70dvh] space-y-sm overflow-y-auto pb-xs"
      onSubmit={async (e) => {
        e.preventDefault()
        const keep = ng !== 'onderhouden'
        await updateProfile({
          nutritionGoal: ng,
          ratePerWeekKg: keep ? rate : undefined,
          targetWeightKg: keep ? (parseNum(target) ?? undefined) : undefined,
          trainingGoal: tg,
          experience: exp,
          trainingDaysPerWeek: days,
          activity: act,
        })
        toast('Doelen opgeslagen. Tik op "Opnieuw berekenen" om je dagdoelen bij te werken.')
        onDone()
      }}
    >
      <Labeled label="Voedingsdoel">
        <select className={select} value={ng} onChange={(e) => setNg(e.target.value as NutritionGoal)}>
          {Object.entries(NUTRITION_GOAL).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </select>
      </Labeled>
      {ng !== 'onderhouden' && (
        <>
          <Segmented value={String(rate)} onChange={(v) => setRate(Number(v))} options={RATES.map((r) => ({ value: String(r), label: `${fmtDec(r)} kg` }))} />
          <NumberInput label="Streefgewicht" suffix="kg" value={target} onChange={(e) => setTarget(e.target.value)} />
        </>
      )}
      <Labeled label="Trainingsdoel">
        <select className={select} value={tg} onChange={(e) => setTg(e.target.value as TrainingGoal)}>
          {Object.entries(TRAINING_GOAL).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </select>
      </Labeled>
      <Labeled label="Ervaring">
        <select className={select} value={exp} onChange={(e) => setExp(e.target.value as Experience)}>
          {Object.entries(EXPERIENCE).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </select>
      </Labeled>
      <Labeled label="Trainingsdagen per week">
        <Segmented value={String(days)} onChange={(v) => setDays(Number(v))} options={[1, 2, 3, 4, 5, 6, 7].map((n) => ({ value: String(n), label: String(n) }))} />
      </Labeled>
      <Labeled label="Activiteit buiten het sporten">
        <select className={select} value={act} onChange={(e) => setAct(e.target.value as ActivityLevel)}>
          {Object.entries(ACTIVITY).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </select>
      </Labeled>
      <Button type="submit" block>
        Opslaan
      </Button>
    </form>
  )
}

function Labeled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <span className="mb-xs block text-caption text-muted">{label}</span>
      {children}
    </div>
  )
}

function WipeForm({ onDone }: { onDone: () => void }) {
  const [text, setText] = useState('')
  return (
    <div className="space-y-sm">
      <p className="text-body text-muted">
        Al je trainingen, voeding, producten en je profiel worden van deze telefoon verwijderd. Dit kan niet ongedaan worden gemaakt. Maak eerst een backup als je twijfelt.
      </p>
      <Input label='Typ "wissen" om te bevestigen' value={text} onChange={(e) => setText(e.target.value)} autoCapitalize="off" />
      <Button
        block
        disabled={text.trim().toLowerCase() !== 'wissen'}
        className="!bg-none !bg-danger"
        onClick={async () => {
          await wipeAll()
          onDone()
        }}
      >
        <Trash2 /> Definitief wissen
      </Button>
    </div>
  )
}
