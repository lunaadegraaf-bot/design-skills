import { Link } from 'react-router-dom'
import { Dumbbell, Flame, Plus, Salad, Sparkles } from 'lucide-react'
import { Button, Card, CardHeader, EmptyState, Logo } from '@/components/ui'
import { isoWeek } from '@/lib/format'

export function HomePage() {
  const week = isoWeek(new Date())
  return (
    <div className="space-y-sm">
      <header className="flex items-center justify-between pb-xs pt-lg">
        <div>
          <Logo className="mb-sm h-6 w-auto" />
          <h1 className="text-heading">Hoi!</h1>
          <p className="text-caption text-muted">Week {week} · nog geen schema</p>
        </div>
      </header>

      <Card delay={0}>
        <CardHeader title="Workouts deze week" icon={<Flame />} />
        <EmptyState
          icon={<Dumbbell />}
          title="Nog geen trainingen"
          text="Het dashboard vult zich met echte data zodra Training en Voeding klaar zijn (fase 3 tot 5)."
        />
      </Card>

      <div className="grid grid-cols-2 gap-sm">
        <Button size="lg" block disabled>
          <Plus /> Start training
        </Button>
        <Button size="lg" variant="secondary" block disabled>
          <Salad /> Voeding
        </Button>
      </div>

      <Card delay={60}>
        <CardHeader title="Fase 1: fundament" icon={<Sparkles />} />
        <p className="text-body text-muted">
          Bekijk alle basiscomponenten in de componentenbibliotheek.
        </p>
        <Link to="/componenten" className="mt-sm block">
          <Button variant="ghost" block>
            Componenten bekijken
          </Button>
        </Link>
      </Card>
    </div>
  )
}
