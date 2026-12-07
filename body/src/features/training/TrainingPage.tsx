import { useState } from 'react'
import { Link, Route, Routes, useNavigate } from 'react-router-dom'
import { CalendarDays, ChevronRight, Copy, Dumbbell, History, ListPlus, MoreHorizontal, Pencil, Play, Plus, Trash2 } from 'lucide-react'
import { ActionSheet, Button, Card, CardHeader, EmptyState, IconButton, toast } from '@/components/ui'
import { PageHeader } from '@/components/layout/PageHeader'
import { useSettings } from '@/db/repo'
import type { Routine } from '@/db/types'
import { MUSCLE_LABEL } from './data/exercises'
import { deleteRoutine, duplicateRoutine, startWorkout, useActiveWorkout, useExerciseMap, usePrograms, useRoutines } from './store'
import { RoutineEditor } from './pages/RoutineEditor'
import { ProgramEditor, WEEKDAYS } from './pages/ProgramEditor'
import { ActiveWorkoutPage } from './pages/ActiveWorkoutPage'
import { ExerciseLibrary } from './pages/ExerciseLibrary'
import { ExerciseDetail } from './pages/ExerciseDetail'
import { HistoryPage, WorkoutDetail } from './pages/HistoryPages'

export function TrainingPage() {
  return (
    <Routes>
      <Route index element={<TrainingHome />} />
      <Route path="actief" element={<ActiveWorkoutPage />} />
      <Route path="routine/:id" element={<RoutineEditor />} />
      <Route path="schema/:id" element={<ProgramEditor />} />
      <Route path="oefeningen" element={<ExerciseLibrary />} />
      <Route path="oefeningen/:id" element={<ExerciseDetail />} />
      <Route path="geschiedenis" element={<HistoryPage />} />
      <Route path="geschiedenis/:id" element={<WorkoutDetail />} />
      <Route path="klaar/:id" element={<WorkoutDetail summary />} />
    </Routes>
  )
}

/** Start een training; vraagt eerst of een lopende training weg mag */
export function useStartWorkout() {
  const nav = useNavigate()
  const settings = useSettings()
  const active = useActiveWorkout()
  return async (routine?: Routine) => {
    if (active) {
      if (!confirm(`Je hebt nog een training bezig ("${active.name}"). Die stoppen en een nieuwe starten?`)) {
        nav('/training/actief')
        return
      }
    }
    await startWorkout({ routine, defaultRestSec: settings.defaultRestSec })
    nav('/training/actief')
  }
}

function TrainingHome() {
  const nav = useNavigate()
  const routines = useRoutines()
  const programs = usePrograms()
  const settings = useSettings()
  const exMap = useExerciseMap()
  const start = useStartWorkout()
  const [menu, setMenu] = useState<Routine | null>(null)

  return (
    <div className="space-y-sm">
      <PageHeader title="Training" />

      <Button size="lg" block onClick={() => void start()}>
        <Play /> Lege training starten
      </Button>

      <div className="grid grid-cols-2 gap-sm">
        <Link to="/training/geschiedenis">
          <Button variant="secondary" block>
            <History /> Geschiedenis
          </Button>
        </Link>
        <Link to="/training/oefeningen">
          <Button variant="secondary" block>
            <Dumbbell /> Oefeningen
          </Button>
        </Link>
      </div>

      <div className="flex items-center justify-between px-xs pt-sm">
        <h2 className="text-title">Mijn trainingen</h2>
        <IconButton label="Nieuwe training" onClick={() => nav('/training/routine/nieuw')}>
          <Plus />
        </IconButton>
      </div>

      {routines.length === 0 ? (
        <Card>
          <EmptyState
            icon={<ListPlus />}
            title="Nog geen trainingen"
            text="Maak een vaste training aan, bijvoorbeeld Push, Pull of Legs."
            action={
              <Button size="sm" onClick={() => nav('/training/routine/nieuw')}>
                <Plus /> Nieuwe training
              </Button>
            }
          />
        </Card>
      ) : (
        routines.map((r, i) => (
          <Card key={r.id} delay={i * 30} className="!p-sm">
            <div className="flex items-center gap-xs pl-xs">
              <button type="button" className="min-w-0 flex-1 text-left" onClick={() => nav(`/training/routine/${r.id}`)}>
                <p className="truncate text-body font-semibold">{r.name}</p>
                <p className="truncate text-caption text-muted">
                  {r.exercises.length} oefening{r.exercises.length === 1 ? '' : 'en'} ·{' '}
                  {[...new Set(r.exercises.map((e) => exMap.get(e.exerciseId)?.primary).filter(Boolean))]
                    .slice(0, 3)
                    .map((m) => MUSCLE_LABEL[m!])
                    .join(', ')}
                </p>
              </button>
              <IconButton label={`Opties voor ${r.name}`} onClick={() => setMenu(r)}>
                <MoreHorizontal />
              </IconButton>
              <Button size="sm" onClick={() => void start(r)} aria-label={`${r.name} starten`}>
                <Play /> Start
              </Button>
            </div>
          </Card>
        ))
      )}

      <div className="flex items-center justify-between px-xs pt-sm">
        <h2 className="text-title">Schema's</h2>
        <IconButton label="Nieuw schema" onClick={() => nav('/training/schema/nieuw')}>
          <Plus />
        </IconButton>
      </div>
      {programs.length === 0 ? (
        <Card>
          <CardHeader title="Weekschema" icon={<CalendarDays />} />
          <p className="mb-sm text-caption text-muted">Koppel je trainingen aan weekdagen. Je actieve schema vult het weekplan op het dashboard.</p>
          <Button variant="ghost" size="sm" block onClick={() => nav('/training/schema/nieuw')} disabled={routines.length === 0}>
            Schema maken
          </Button>
        </Card>
      ) : (
        <Card padded={false}>
          {programs.map((p) => (
            <Link key={p.id} to={`/training/schema/${p.id}`} className="flex min-h-16 items-center gap-sm border-b border-line px-md py-sm last:border-b-0 active:bg-white/5">
              <CalendarDays className="size-5 text-blush" />
              <span className="min-w-0 flex-1">
                <span className="block text-body font-semibold">
                  {p.name}
                  {settings.activeProgramId === p.id && <span className="ml-xs rounded-pill bg-rose/20 px-xs py-0.5 text-[11px] text-blush">Actief</span>}
                </span>
                <span className="block truncate text-caption text-muted">
                  {[...p.days]
                    .sort((a, b) => a.weekday - b.weekday)
                    .map((d) => `${WEEKDAYS[d.weekday - 1].slice(0, 2)} ${routines.find((r) => r.id === d.routineId)?.name ?? ''}`)
                    .join(' · ') || 'Nog geen dagen'}
                </span>
              </span>
              <ChevronRight className="size-5 text-muted" />
            </Link>
          ))}
        </Card>
      )}

      <ActionSheet
        open={!!menu}
        onClose={() => setMenu(null)}
        title={menu?.name}
        actions={
          menu
            ? [
                { label: 'Bewerken', icon: <Pencil />, onSelect: () => nav(`/training/routine/${menu.id}`) },
                { label: 'Dupliceren', icon: <Copy />, onSelect: () => void duplicateRoutine(menu.id).then(() => toast('Training gedupliceerd')) },
                {
                  label: 'Verwijderen',
                  icon: <Trash2 />,
                  danger: true,
                  onSelect: async () => {
                    if (!confirm(`"${menu.name}" verwijderen? Je trainingsgeschiedenis blijft bewaard.`)) return
                    await deleteRoutine(menu.id)
                    toast('Training verwijderd')
                  },
                },
              ]
            : []
        }
      />
    </div>
  )
}
