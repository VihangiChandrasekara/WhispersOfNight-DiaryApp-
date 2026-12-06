'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { format, startOfMonth } from 'date-fns'
import { Flame, PenLine, BookOpen, Heart, Smile } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useApp } from '@/components/AppContext'
import MoodPicker from '@/components/MoodPicker'
import EntryCard, { EntryRow } from '@/components/EntryCard'
import { MoodDistribution } from '@/components/MoodCharts'
import { fetchEntries } from '@/lib/data'
import { moodOf } from '@/lib/moods'
import MoodSticker from '@/components/MoodSticker'
import { computeStreak, todayStr } from '@/lib/utils'

type MoodRow = { mood: string; mood_date: string }

export default function Dashboard() {
  const { user, profile } = useApp()
  const sb = createClient()
  const [recent, setRecent] = useState<EntryRow[] | null>(null)
  const [streak, setStreak] = useState(0)
  const [month, setMonth] = useState(0)
  const [total, setTotal] = useState(0)
  const [mood, setMood] = useState<string | null>(null)
  const [monthMoods, setMonthMoods] = useState<MoodRow[]>([])

  useEffect(() => {
    fetchEntries({ limit: 3 }).then(setRecent)
    ;(async () => {
      const { data } = await sb.from('diary_entries').select('entry_date').eq('is_draft', false)
      const dates = (data ?? []).map((d) => d.entry_date as string)
      setStreak(computeStreak(dates)); setTotal(dates.length)
      const ms = format(startOfMonth(new Date()), 'yyyy-MM-dd')
      setMonth(dates.filter((d) => d >= ms).length)
      const { data: moods } = await sb.from('daily_moods').select('mood,mood_date').gte('mood_date', ms).lte('mood_date', todayStr())
      const moodRows = (moods ?? []) as MoodRow[]
      setMonthMoods(moodRows)
      setMood(moodRows.find((d) => d.mood_date === todayStr())?.mood ?? null)
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function pick(k: string | null) {
    setMood(k)
    if (k) await sb.from('daily_moods').upsert({ user_id: user.id, mood: k, mood_date: todayStr() }, { onConflict: 'user_id,mood_date' })
    else await sb.from('daily_moods').delete().eq('mood_date', todayStr())
  }
  const hour = new Date().getHours()
  const greet = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
  const name = profile?.username || user.email?.split('@')[0]
  return (
    <div className="space-y-5">
      <section className="dashboard-hero relative overflow-hidden rounded-3xl p-6 md:p-7">
        <div className="relative z-10">
          <p className="text-xs font-medium uppercase tracking-[.16em] text-lav-200">{format(new Date(), 'EEEE, d MMMM yyyy')}</p>
          <h1 className="mt-2 flex items-center gap-2 font-display text-3xl font-semibold text-white md:text-4xl">{greet}, {name}! <Heart className="text-lav-200" size={27} /></h1>
          <p className="mt-1 text-sm text-slate-200">Every day has a story worth remembering.</p>
          <Link href="/diary/new" className="btn-primary mt-5"><PenLine size={16} /> Write today&apos;s entry</Link>
        </div>
      </section>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="card flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-orange-400/10"><Flame className="text-orange-400" /></span>
          <div><div className="text-xl font-semibold text-white">{streak} {streak === 1 ? 'Day' : 'Days'}</div><div className="muted text-xs">Writing streak</div></div>
        </div>
        <div className="card flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-lav-500/15"><PenLine className="text-lav-300" /></span>
          <div><div className="text-xl font-semibold text-white">{month} <span className="muted text-xs font-normal">this month</span></div><div className="muted text-xs">{total} total memories</div></div>
        </div>
        <Link href="/mood" className="card flex items-center gap-3 transition hover:border-lav-400/50">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-400/10"><MoodSticker mood={mood ?? 'calm'} size={36} /></span>
          <div><div className="font-semibold text-white">{moodOf(mood)?.label ?? 'Check in'}</div><div className="muted text-xs">Today&apos;s mood</div></div>
        </Link>
      </div>
      <div className="card space-y-3 py-4">
        <div className="flex items-center gap-2"><Smile className="text-lav-300" size={18} /><span className="font-medium text-white">How are you feeling today?</span>{mood && <span className="muted text-sm">- {moodOf(mood)?.label}</span>}</div>
        <MoodPicker value={mood} onChange={pick} />
      </div>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_15rem]">
        <section className="min-w-0 space-y-3">
          <div className="flex items-center justify-between"><h2 className="text-lg font-semibold text-white">Your recent memories</h2><Link href="/diary" className="text-sm text-lav-300 hover:underline">View all →</Link></div>
          {recent === null ? <p className="muted">Loading…</p> : recent.length === 0 ? <div className="card muted text-center">Nothing here yet - <Link href="/diary/new" className="text-lav-300">write your first memory</Link>.</div> : recent.map((e) => <EntryCard key={e.id} e={e} />)}
        </section>
        <aside className="card space-y-2">
          <div className="flex items-center justify-between"><h2 className="font-semibold text-white">Mood summary</h2><span className="muted text-[10px]">This month</span></div>
          <MoodDistribution data={monthMoods} compact />
        </aside>
      </div>
    </div>
  )
}
