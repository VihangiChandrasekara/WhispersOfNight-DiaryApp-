'use client'
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { MOODS, moodOf } from '@/lib/moods'
import MoodSticker from '@/components/MoodSticker'

type DM = { mood: string; mood_date: string }
const tip = { contentStyle: { background: '#15102d', border: '1px solid #493a73', borderRadius: 12, color: '#efe8ff' } }

export function MoodDistribution({ data, compact = false }: { data: DM[]; compact?: boolean }) {
  const counts = MOODS.map((m) => ({ ...m, count: data.filter((d) => d.mood === m.key).length })).filter((m) => m.count)
  if (!counts.length) return <p className="muted text-sm">No mood data in this period.</p>
  return (
    <div className={compact ? 'space-y-2' : 'grid items-center gap-4 sm:grid-cols-2'}>
      <ResponsiveContainer width="100%" height={compact ? 170 : 220}>
        <PieChart><Pie data={counts} dataKey="count" nameKey="label" innerRadius={compact ? 42 : 50} outerRadius={compact ? 68 : 85} paddingAngle={2}>{counts.map((c) => <Cell key={c.key} fill={c.color} stroke="none" />)}</Pie><Tooltip {...tip} /></PieChart>
      </ResponsiveContainer>
      <ul className="space-y-1.5 text-sm">{counts.sort((a, b) => b.count - a.count).map((c) => <li key={c.key} className="flex items-center gap-2"><span className="h-3 w-3 rounded-full" style={{ background: c.color }} /><MoodSticker mood={c.key} size={24} />{c.label}<span className="muted ml-auto">{c.count}</span></li>)}</ul>
    </div>
  )
}

export function MoodTrend({ data }: { data: DM[] }) {
  const rows = [...data].sort((a, b) => a.mood_date.localeCompare(b.mood_date)).map((d) => ({ date: d.mood_date.slice(5), score: moodOf(d.mood)?.score ?? 3, label: moodOf(d.mood)?.label }))
  if (!rows.length) return <p className="muted text-sm">No mood data in this period.</p>
  return (
    <ResponsiveContainer width="100%" height={220}>
      <LineChart data={rows}><CartesianGrid stroke="#33265d" strokeDasharray="3 3" /><XAxis dataKey="date" stroke="#a9a0be" fontSize={12} /><YAxis domain={[1, 5]} ticks={[1, 2, 3, 4, 5]} stroke="#a9a0be" fontSize={12} /><Tooltip {...tip} formatter={(v: any, _n: any, p: any) => [p.payload.label, 'Mood']} /><Line type="monotone" dataKey="score" stroke="#bd95ff" strokeWidth={2.5} dot={{ r: 3, fill: '#bd95ff' }} /></LineChart>
    </ResponsiveContainer>
  )
}

export function Bars({ data, color = '#a458f4' }: { data: { name: string; value: number }[]; color?: string }) {
  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={data}><CartesianGrid stroke="#33265d" strokeDasharray="3 3" /><XAxis dataKey="name" stroke="#a9a0be" fontSize={12} /><YAxis allowDecimals={false} stroke="#a9a0be" fontSize={12} /><Tooltip {...tip} cursor={{ fill: 'rgba(164,88,244,.12)' }} /><Bar dataKey="value" fill={color} radius={[6, 6, 0, 0]} /></BarChart>
    </ResponsiveContainer>
  )
}
