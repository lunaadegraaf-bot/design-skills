import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ChevronLeft, Trash2 } from 'lucide-react'
import { Button, Card, IconButton, Input, toast } from '@/components/ui'
import { db } from '@/db/db'
import { updateSettings, useSettings } from '@/db/repo'
import { deleteProgram, saveProgram, useRoutines } from '../store'

export const WEEKDAYS = ['Maandag', 'Dinsdag', 'Woensdag', 'Donderdag', 'Vrijdag', 'Zaterdag', 'Zondag']

/** Schema: koppel trainingen aan weekdagen */
export function ProgramEditor() {
  const { id } = useParams()
  const isNew = !id || id === 'nieuw'
  const nav = useNavigate()
  const routines = useRoutines()
  const settings = useSettings()
  const [name, setName] = useState('')
  const [days, setDays] = useState<Record<number, string>>({})
  const [loaded, setLoaded] = useState(isNew)

  useEffect(() => {
    if (isNew) return
    void db.programs.get(id!).then((p) => {
      if (!p) return nav('/training', { replace: true })
      setName(p.name)
      setDays(Object.fromEntries(p.days.map((d) => [d.weekday, d.routineId])))
      setLoaded(true)
    })
  }, [id, isNew, nav])

  async function save() {
    const pid = await saveProgram({
      id: isNew ? undefined : id,
      name: name.trim(),
      days: Object.entries(days)
        .filter(([, r]) => r)
        .map(([w, routineId]) => ({ weekday: Number(w), routineId })),
    })
    // Eerste schema wordt automatisch actief
    if (!settings.activeProgramId) await updateSettings({ activeProgramId: pid })
    toast('Schema opgeslagen')
    nav('/training', { replace: true })
  }

  if (!loaded) return null
  const select = 'glass h-12 w-full rounded-2xl px-sm text-body outline-none'

  return (
    <div className="space-y-sm pb-lg">
      <header className="flex items-center gap-xs pb-xs pt-lg">
        <IconButton label="Terug" onClick={() => nav(-1)}>
          <ChevronLeft />
        </IconButton>
        <h1 className="flex-1 text-title">{isNew ? 'Nieuw schema' : 'Schema bewerken'}</h1>
        <Button size="sm" disabled={!name.trim()} onClick={() => void save()}>
          Opslaan
        </Button>
      </header>
      <Input label="Naam" placeholder="Bijv. Push / Pull / Legs" value={name} onChange={(e) => setName(e.target.value)} />
      {routines.length === 0 && <p className="text-caption text-blush">Maak eerst een of meer trainingen aan om ze aan dagen te koppelen.</p>}
      <Card padded={false}>
        {WEEKDAYS.map((d, i) => (
          <div key={d} className="flex items-center gap-sm border-b border-line px-md py-xs last:border-b-0">
            <span className="w-24 text-body">{d}</span>
            <select className={select} value={days[i + 1] ?? ''} onChange={(e) => setDays((s) => ({ ...s, [i + 1]: e.target.value }))} aria-label={`Training op ${d}`}>
              <option value="">Rustdag</option>
              {routines.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>
        ))}
      </Card>
      {!isNew && (
        <div className="grid grid-cols-2 gap-sm">
          <Button variant="secondary" disabled={settings.activeProgramId === id} onClick={() => void updateSettings({ activeProgramId: id }).then(() => toast('Actief schema ingesteld'))}>
            {settings.activeProgramId === id ? 'Actief schema' : 'Maak actief'}
          </Button>
          <Button
            variant="ghost"
            className="!border-danger/40 !text-danger"
            onClick={async () => {
              if (!confirm('Dit schema verwijderen? Je trainingen zelf blijven bestaan.')) return
              await deleteProgram(id!)
              nav('/training', { replace: true })
            }}
          >
            <Trash2 /> Verwijderen
          </Button>
        </div>
      )}
    </div>
  )
}
