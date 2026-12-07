import { useId } from 'react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

export type Point = { t: number; v: number }

const dateFmt = new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'short' })

/** Lijngrafiek met zachte gloed in de huisstijl */
export function TrendChart({ data, unit, tone = 'rose', height = 180 }: { data: Point[]; unit: string; tone?: 'rose' | 'lilac'; height?: number }) {
  const id = useId().replace(/:/g, '')
  const color = tone === 'rose' ? 'var(--color-rose)' : 'var(--color-lilac)'
  return (
    <div style={{ height }} className="-ml-sm">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id={`fill-${id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={color} stopOpacity={0.35} />
              <stop offset="1" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="rgb(255 255 255 / 0.06)" vertical={false} />
          <XAxis dataKey="t" type="number" scale="time" domain={['dataMin', 'dataMax']} tickFormatter={(t) => dateFmt.format(t)} tick={{ fill: 'rgb(245 238 244 / 0.5)', fontSize: 11 }} axisLine={false} tickLine={false} minTickGap={24} />
          <YAxis width={44} tick={{ fill: 'rgb(245 238 244 / 0.5)', fontSize: 11 }} axisLine={false} tickLine={false} domain={['auto', 'auto']} tickFormatter={(v) => String(Math.round(v))} />
          <Tooltip
            cursor={{ stroke: 'rgb(255 255 255 / 0.2)' }}
            contentStyle={{ background: 'var(--color-plum)', border: '1px solid var(--color-line)', borderRadius: 14, color: 'var(--color-mist)', fontSize: 13 }}
            labelFormatter={(t) => dateFmt.format(t as number)}
            formatter={(v) => [`${Math.round(Number(v) * 10) / 10} ${unit}`, '']}
            separator=""
          />
          <Area type="monotone" dataKey="v" stroke={color} strokeWidth={2.5} fill={`url(#fill-${id})`} dot={{ r: 3, fill: color, strokeWidth: 0 }} activeDot={{ r: 5, fill: color, stroke: 'var(--color-mist)', strokeWidth: 2 }} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
