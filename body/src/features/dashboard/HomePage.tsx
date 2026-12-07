import { Link } from 'react-router-dom'
import { Dumbbell, Flame, Plus, Salad, Target } from 'lucide-react'
import { Button, Card, CardHeader, EmptyState, Logo } from '@/components/ui'
import { useProfile } from '@/db/repo'
import { formatNumber, isoWeek } from '@/lib/format'

function greeting(h: number) {
  if (h < 6) return 'Goedenacht'
  if (h < 12) return 'Goedemorgen'
  if (h < 18) return 'Goedemiddag'
  return 'Goedenavond'
}

export function HomePage() {
  const profile = useProfile()
  const week = isoWeek(new Date())
  if (!profile) return null
  const t = profile.targets
  return (
    <div className="space-y-sm">
      <header className="pb-xs pt-lg">
        <Logo className="mb-sm h-6 w-auto" />
        <h1 className="text-heading">
          {greeting(new Date().getHours())}, {profile.name}
        </h1>
        <p className="text-caption text-muted">Week {week} · nog geen schema</p>
      </header>

      <Card delay={0}>
        <CardHeader title="Je dagdoel" icon={<Target />} />
        <p className="text-heading">
          {formatNumber(t.kcal)} <span className="text-body font-normal text-muted">kcal</span>
        </p>
        <p className="text-caption text-muted">
          Eiwit {t.proteinG} g · Koolhydraten {t.carbsG} g · Vet {t.fatG} g
        </p>
      </Card>

      <Card delay={40}>
        <CardHeader title="Workouts deze week" icon={<Flame />} />
        <EmptyState
          icon={<Dumbbell />}
          title={`0 / ${profile.trainingDaysPerWeek}`}
          text="Het volledige dashboard volgt in fase 5, met echte data uit Training en Voeding."
        />
      </Card>

      <div className="grid grid-cols-2 gap-sm">
        <Link to="/training">
          <Button size="lg" block>
            <Plus /> Start training
          </Button>
        </Link>
        <Link to="/voeding/toevoegen">
          <Button size="lg" variant="secondary" block>
            <Salad /> Voeding
          </Button>
        </Link>
      </div>
    </div>
  )
}
