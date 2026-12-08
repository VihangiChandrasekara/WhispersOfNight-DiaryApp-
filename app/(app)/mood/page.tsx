'use client'
import { useEffect, useState } from 'react'
import { format, parseISO, subDays } from 'date-fns'
import { useApp } from '@/components/AppContext'
import MoodPicker from '@/components/MoodPicker'
import { MoodDistribution, MoodTrend } from '@/components/MoodCharts'
import { moodOf } from '@/lib/moods'
import MoodSticker from '@/components/MoodSticker'
import { cx, syncDailyMood, todayStr } from '@/lib/utils'
import { getActiveVault } from '@/lib/e2ee'
import { getDecryptedMoods } from '@/lib/e2ee-data'

type DM = { mood: string; mood_date: string }

export default function MoodTracker() {
  const { user } = useApp()
  const [range, setRange] = useState(7)
  const [data, setData] = useState<DM[]>([])
  const [today, setToday] = useState<string | null>(null)
  const [error, setError] = useState('')

  async function load() {
    const from = format(subDays(new Date(), range - 1), 'yyyy-MM-dd')
    try {
      const moods = await getDecryptedMoods(user.id, getActiveVault(user.id))
      const filtered = moods.filter((item) => item.mood_date >= from).sort((a, b) => b.mood_date.localeCompare(a.mood_date))
      setData(filtered)
      setToday(filtered.find((d) => d.mood_date === todayStr())?.mood ?? null)
      setError('')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load mood history.')
    }
  }
  useEffect(() => { void load() }, [range, user.id]) // eslint-disable-line react-hooks/exhaustive-deps

  async function pick(k: string | null) {
    try {
      await syncDailyMood(user.id, todayStr(), k)
      await load()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save today’s mood.')
    }
  }
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-semibold text-white">Mood tracker</h1>
        <div className="flex gap-1">{[7, 30, 90].map((r) => <button key={r} onClick={() => setRange(r)} className={cx('btn-ghost !py-1.5', range === r && '!border-lav-400 text-lav-300')}>{r === 7 ? 'Week' : r === 30 ? 'Month' : '3 months'}</button>)}</div></div>
      {error && <p role="alert" className="rounded-lg bg-red-500/10 p-3 text-sm text-red-200">{error}</p>}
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
