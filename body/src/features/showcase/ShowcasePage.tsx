import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, Droplet, Flame, Leaf, ScanBarcode, Wheat } from 'lucide-react'
import {
  Button,
  Card,
  CardHeader,
  FabButton,
  IconButton,
  Input,
  Logo,
  NumberInput,
  ProgressBar,
  ProgressRing,
  SearchInput,
  Segmented,
} from '@/components/ui'

/** Overzicht van alle basiscomponenten (fase 1) */
export function ShowcasePage() {
  const nav = useNavigate()
  const [tab, setTab] = useState<'dag' | 'week' | 'maand'>('dag')
  return (
    <div className="space-y-sm pb-lg">
      <header className="flex items-center gap-xs pb-xs pt-lg">
        <IconButton label="Terug" onClick={() => nav(-1)}>
          <ChevronLeft />
        </IconButton>
        <h1 className="text-title">Componenten</h1>
      </header>

      <Card delay={0}>
        <CardHeader title="Logo" />
        <div className="flex items-center justify-around py-sm">
          <Logo className="h-12 w-auto" />
          <Logo variant="rose" className="h-12 w-auto" />
          <img src={`${import.meta.env.BASE_URL}icons/icon-192.png`} alt="App-icoon" className="size-16 rounded-[18px] border border-line" />
        </div>
      </Card>

      <Card delay={40}>
        <CardHeader title="Knoppen" />
        <div className="grid grid-cols-2 gap-sm">
          <Button>Primair</Button>
          <Button variant="secondary">Secundair</Button>
          <Button variant="ghost">Ghost</Button>
          <div className="flex items-center justify-center gap-xs">
            <FabButton label="Toevoegen" />
            <IconButton label="Scan barcode">
              <ScanBarcode />
            </IconButton>
          </div>
        </div>
      </Card>

      <Card delay={80}>
        <div className="flex items-start justify-between">
          <p className="text-body">
            Je kunt nog <span className="text-title font-bold">639</span> calorieën eten
          </p>
          <Flame className="size-5 text-blush" />
        </div>
        <ProgressBar value={1169 / 1808} className="my-sm" label="Calorieën" />
        <div className="flex justify-between text-caption">
          <span className="text-blush">1.169 calorieën gegeten</span>
          <span className="text-muted">Doel: 1.808</span>
        </div>
      </Card>

      <div className="grid grid-cols-3 gap-xs">
        {[
          { l: 'Koolhydraten', v: 0.66, g: 76, i: <Wheat />, t: 'rose' as const },
          { l: 'Eiwitten', v: 0.74, g: 30, i: <Droplet />, t: 'blush' as const },
          { l: 'Vetten', v: 0.44, g: 28, i: <Leaf />, t: 'lilac' as const },
        ].map((m, i) => (
          <Card key={m.l} delay={120 + i * 30} className="flex flex-col items-center gap-xs !p-sm">
            <div className="flex w-full items-center justify-between text-[11px] text-muted">
              {m.l}
              <span className="text-blush [&_svg]:size-3.5">{m.i}</span>
            </div>
            <ProgressRing value={m.v} size={72} stroke={7} tone={m.t} label={m.l}>
              <span className="text-title text-blush">
                {Math.round(m.v * 100)}
                <sup className="text-[10px]">%</sup>
              </span>
            </ProgressRing>
            <span className="text-caption">
              <b>{m.g}</b>
              <span className="text-muted">g over</span>
            </span>
          </Card>
        ))}
      </div>

      <Card delay={200}>
        <CardHeader title="Invoer" />
        <div className="space-y-sm">
          <SearchInput placeholder="Zoek een product, maaltijd of recept…" />
          <div className="grid grid-cols-2 gap-sm">
            <NumberInput label="Gewicht" suffix="kg" placeholder="80" />
            <NumberInput label="Reps" decimal={false} placeholder="8" />
          </div>
          <Input label="Naam" placeholder="Je naam" />
        </div>
      </Card>

      <Card delay={240}>
        <CardHeader title="Tabs" />
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'dag', label: 'Dag' },
            { value: 'week', label: 'Week' },
            { value: 'maand', label: 'Maand' },
          ]}
        />
      </Card>

      <Card delay={280}>
        <CardHeader title="Typografie" />
        <p className="text-display">body</p>
        <p className="text-heading">Heading</p>
        <p className="text-title">Titel</p>
        <p className="text-body">Body-tekst voor gewone inhoud.</p>
        <p className="text-caption text-muted">Caption, secundaire tekst</p>
      </Card>
    </div>
  )
}
