import { Bar, BarChart, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { isoWeek } from '@/lib/format'
import { niceMax } from '@/lib/calc/progress'

const tick = { fill: 'rgb(245 238 244 / 0.55)', fontSize: 11 }
const tooltipStyle = {
  background: 'var(--color-plum)',
  border: '1px solid var(--color-line)',
  borderRadius: 14,
  color: 'var(--color-mist)',
  fontSize: 13,
}
const nf = new Intl.NumberFormat('nl-NL', { maximumFractionDigits: 1 })
const dateFmt = new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'short' })

export type BarPoint = { ws: number; v: number | null }

/** Staafgrafiek per week, met optionele doellijn. Eén reeks, dus geen legenda: de kaarttitel noemt hem. */
export function WeekBars({
  data,
  unit,
  target,
  targetLabel = 'Doel',
  tone = 'rose',
  format = (v: number) => nf.format(v),
  height = 160,
}: {
  data: BarPoint[]
  unit: string
  target?: number
  targetLabel?: string
  tone?: 'rose' | 'lilac'
  format?: (v: number) => string
  height?: number
}) {
  const color = tone === 'rose' ? 'var(--color-rose)' : 'var(--color-lilac)'
  const max = Math.max(target ?? 0, ...data.map((d) => d.v ?? 0))
  const top = niceMax(max * 1.05)
  return (
    <div style={{ height }} className="-ml-sm">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 12, right: 8, bottom: 0, left: 0 }} barCategoryGap={data.length > 20 ? 1 : 3}>
          <CartesianGrid stroke="rgb(255 255 255 / 0.06)" vertical={false} />
          <XAxis dataKey="ws" tickFormatter={(t) => `wk ${isoWeek(new Date(t))}`} tick={tick} axisLine={false} tickLine={false} minTickGap={16} />
          <YAxis width={44} tick={tick} axisLine={false} tickLine={false} domain={[0, top]} ticks={[0, 1, 2, 3, 4, 5].map((i) => (top * i) / 5)} tickFormatter={(v) => format(v)} allowDecimals={false} />
          <Tooltip
            cursor={{ fill: 'rgb(255 255 255 / 0.05)' }}
            contentStyle={tooltipStyle}
            labelFormatter={(t) => `Week ${isoWeek(new Date(t as number))} · vanaf ${dateFmt.format(t as number)}`}
            formatter={(v) => [v == null ? 'geen data' : `${format(Number(v))} ${unit}`, '']}
            separator=""
          />
          {target != null && target > 0 && (
            <ReferenceLine y={target} stroke="var(--color-blush)" strokeDasharray="4 4" strokeOpacity={0.7} label={{ value: targetLabel, position: 'insideTopRight', fill: 'rgb(245 238 244 / 0.65)', fontSize: 11 }} />
          )}
          <Bar dataKey="v" fill={color} radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export type WeightPoint = { t: number; v?: number; trend?: number }

/** Gewicht per meting, met trendlijn en streefgewicht als doellijn */
export function WeightChart({ data, target, height = 200 }: { data: WeightPoint[]; target?: number; height?: number }) {
  const values = data.flatMap((d) => [d.v, d.trend]).filter((v): v is number => v != null)
  if (target) values.push(target)
  const lo = Math.floor(Math.min(...values) - 1)
  const hi = Math.ceil(Math.max(...values) + 1)
  return (
    <div style={{ height }} className="-ml-sm">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 12, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="rgb(255 255 255 / 0.06)" vertical={false} />
          <XAxis dataKey="t" type="number" scale="time" domain={['dataMin', 'dataMax']} tickFormatter={(t) => dateFmt.format(t)} tick={tick} axisLine={false} tickLine={false} minTickGap={24} />
          <YAxis width={44} tick={tick} axisLine={false} tickLine={false} domain={[lo, hi]} tickFormatter={(v) => nf.format(v)} allowDecimals={false} />
          <Tooltip
            cursor={{ stroke: 'rgb(255 255 255 / 0.2)' }}
            contentStyle={tooltipStyle}
            labelFormatter={(t) => dateFmt.format(t as number)}
            formatter={(v, name) => [`${nf.format(Number(v))} kg`, name === 'trend' ? 'Trend ' : 'Gewicht ']}
            separator=""
          />
          {target != null && (
            <ReferenceLine y={target} stroke="var(--color-blush)" strokeDasharray="4 4" strokeOpacity={0.7} label={{ value: `Doel ${nf.format(target)} kg`, position: 'insideBottomRight', fill: 'rgb(245 238 244 / 0.65)', fontSize: 11 }} />
          )}
          <Line dataKey="trend" type="linear" stroke="var(--color-lilac)" strokeWidth={2} strokeDasharray="6 4" dot={false} activeDot={false} connectNulls isAnimationActive={false} />
          <Line
            dataKey="v"
            type="monotone"
            stroke="var(--color-rose)"
            strokeWidth={2}
            connectNulls
            dot={{ r: 4, fill: 'var(--color-rose)', stroke: 'var(--color-plum)', strokeWidth: 2 }}
            activeDot={{ r: 6, fill: 'var(--color-rose)', stroke: 'var(--color-mist)', strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}
