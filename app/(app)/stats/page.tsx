'use client'
import { useEffect, useState } from 'react'
import { eachMonthOfInterval, format, subMonths } from 'date-fns'
import { createClient } from '@/lib/supabase/client'
import { Bars, MoodDistribution } from '@/components/MoodCharts'
import { computeStreak, wordCount } from '@/lib/utils'

export default function Stats() {
  const [s, setS] = useState<any>(null)
  useEffect(() => {
    ;(async () => {
      const sb = createClient()
      const { data: e } = await sb.from('diary_entries').select('entry_date,content,is_draft').eq('is_draft', false)
      const { data: m } = await sb.from('daily_moods').select('mood,mood_date')
      const entries = e ?? []
      const months = eachMonthOfInterval({ start: subMonths(new Date(), 5), end: new Date() }).map((d) => {
        const k = format(d, 'yyyy-MM')
        return { name: format(d, 'MMM'), value: entries.filter((x) => x.entry_date.startsWith(k)).length }
      })
      const dow = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((name, i) => ({ name, value: entries.filter((x) => new Date(x.entry_date + 'T00:00').getDay() === i).length }))
      const words = entries.reduce((a, x) => a + wordCount(x.content), 0)
      setS({ months, dow, words, total: entries.length, streak: computeStreak(entries.map((x) => x.entry_date)), moods: m ?? [] })
    })()
  }, [])
  if (!s) return <p className="muted">Crunching your memories…</p>
  const tile = (v: string | number, l: string) => <div className="card"><div className="text-2xl font-semibold text-white">{v}</div><div className="muted text-sm">{l}</div></div>
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-semibold text-white">Statistics</h1>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{tile(s.total, 'Entries')}{tile(s.words.toLocaleString(), 'Words written')}{tile(s.total ? Math.round(s.words / s.total) : 0, 'Avg words / entry')}{tile(`${s.streak}d`, 'Current streak')}</div>
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="card"><span className="label">Entries per month</span><Bars data={s.months} /></div>
        <div className="card"><span className="label">Favourite writing day</span><Bars data={s.dow} color="#5eead4" /></div>
        <div className="card lg:col-span-2"><span className="label">All-time moods</span><MoodDistribution data={s.moods} /></div>
      </div>
    </div>
  )
}
