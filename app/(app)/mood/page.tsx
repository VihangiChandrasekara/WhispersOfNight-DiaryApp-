'use client'
import { useEffect, useState } from 'react'
import { format, parseISO, subDays } from 'date-fns'
import { createClient } from '@/lib/supabase/client'
import { useApp } from '@/components/AppContext'
import MoodPicker from '@/components/MoodPicker'
import { MoodDistribution, MoodTrend } from '@/components/MoodCharts'
import { moodOf } from '@/lib/moods'
import MoodSticker from '@/components/MoodSticker'
import { cx, todayStr } from '@/lib/utils'

type DM = { mood: string; mood_date: string }

export default function MoodTracker() {
  const { user } = useApp()
  const [range, setRange] = useState(7)
  const [data, setData] = useState<DM[]>([])
  const [today, setToday] = useState<string | null>(null)

  async function load() {
    const from = format(subDays(new Date(), range - 1), 'yyyy-MM-dd')
    const { data } = await createClient().from('daily_moods').select('mood,mood_date').gte('mood_date', from).order('mood_date', { ascending: false })
    setData((data ?? []) as DM[])
    setToday(((data ?? []) as DM[]).find((d) => d.mood_date === todayStr())?.mood ?? null)
  }
  useEffect(() => { load() }, [range]) // eslint-disable-line react-hooks/exhaustive-deps

  async function pick(k: string | null) {
    const sb = createClient()
    if (k) await sb.from('daily_moods').upsert({ user_id: user.id, mood: k, mood_date: todayStr() }, { onConflict: 'user_id,mood_date' })
    else await sb.from('daily_moods').delete().eq('mood_date', todayStr())
    load()
  }
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-semibold text-white">Mood tracker</h1>
        <div className="flex gap-1">{[7, 30, 90].map((r) => <button key={r} onClick={() => setRange(r)} className={cx('btn-ghost !py-1.5', range === r && '!border-lav-400 text-lav-300')}>{r === 7 ? 'Week' : r === 30 ? 'Month' : '3 months'}</button>)}</div></div>
      <div className="card space-y-3"><span className="label">Today</span><MoodPicker value={today} onChange={pick} /></div>
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="card"><span className="label">Mood over time (1 low – 5 high)</span><MoodTrend data={data} /></div>
        <div className="card"><span className="label">Mood breakdown</span><MoodDistribution data={data} /></div>
      </div>
      <div className="card"><span className="label">History</span>
        {data.length === 0 ? <p className="muted text-sm">Nothing logged yet.</p> : <ul className="divide-y divide-ink-600/60">{data.map((d) => <li key={d.mood_date} className="flex items-center justify-between py-2 text-sm"><span>{format(parseISO(d.mood_date), 'EEE, d MMM')}</span><span className="inline-flex items-center gap-1"><MoodSticker mood={d.mood} size={24} />{moodOf(d.mood)?.label}</span></li>)}</ul>}
      </div>
    </div>
  )
}
