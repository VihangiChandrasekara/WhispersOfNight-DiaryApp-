'use client'
import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { addMonths, eachDayOfInterval, endOfMonth, format, getDay, parseISO, startOfMonth } from 'date-fns'
import { ChevronLeft, ChevronRight, PenLine } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { MOODS, moodOf } from '@/lib/moods'
import { cx, stripHtml } from '@/lib/utils'
import MoodSticker from '@/components/MoodSticker'

type Row = { id: string; title: string; content: string; mood: string | null; entry_date: string }

export default function Calendar() {
  const [cursor, setCursor] = useState(() => startOfMonth(new Date()))
  const [rows, setRows] = useState<Row[]>([])
  const [moods, setMoods] = useState<Record<string, string>>({})
  const [sel, setSel] = useState(format(new Date(), 'yyyy-MM-dd'))

  useEffect(() => {
    const sb = createClient()
    const from = format(cursor, 'yyyy-MM-dd'); const to = format(endOfMonth(cursor), 'yyyy-MM-dd')
    sb.from('diary_entries').select('id,title,content,mood,entry_date').gte('entry_date', from).lte('entry_date', to).then(({ data }) => setRows((data ?? []) as Row[]))
    sb.from('daily_moods').select('mood,mood_date').gte('mood_date', from).lte('mood_date', to).then(({ data }) => setMoods(Object.fromEntries((data ?? []).map((d) => [d.mood_date, d.mood]))))
  }, [cursor])

  const days = useMemo(() => eachDayOfInterval({ start: cursor, end: endOfMonth(cursor) }), [cursor])
  const byDate = useMemo(() => { const m: Record<string, Row[]> = {}; rows.forEach((r) => (m[r.entry_date] ??= []).push(r)); return m }, [rows])
  const dayEntries = byDate[sel] ?? []
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-semibold text-white">Calendar</h1>
      <div className="grid gap-5 lg:grid-cols-[1fr_20rem]">
        <div className="card">
          <div className="mb-4 flex items-center justify-between">
            <button className="btn-ghost" aria-label="Previous month" onClick={() => setCursor(addMonths(cursor, -1))}><ChevronLeft size={16} /></button>
            <span className="font-semibold text-white">{format(cursor, 'MMMM yyyy')}</span>
            <button className="btn-ghost" aria-label="Next month" onClick={() => setCursor(addMonths(cursor, 1))}><ChevronRight size={16} /></button>
          </div>
          <div className="muted mb-1 grid grid-cols-7 text-center text-xs">{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => <div key={d}>{d}</div>)}</div>
          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: getDay(cursor) }).map((_, i) => <div key={`b${i}`} />)}
            {days.map((d) => {
              const k = format(d, 'yyyy-MM-dd'); const has = !!byDate[k]; const mk = moods[k] ?? byDate[k]?.find((e) => e.mood)?.mood
              return (
                <button key={k} onClick={() => setSel(k)} className={cx('flex aspect-square flex-col items-center justify-center rounded-xl border text-sm transition', sel === k ? 'border-lav-400 bg-lav-500/20' : 'border-transparent hover:bg-ink-700', has && 'font-semibold text-white')}>
                  <span>{format(d, 'd')}</span>
                  <span className="flex h-4 items-center justify-center">{mk ? <MoodSticker mood={mk} size={16} /> : has ? <span className="inline-block h-1.5 w-1.5 rounded-full bg-lav-400" /> : ''}</span>
                </button>
              )
            })}
          </div>
          <div className="muted mt-4 flex flex-wrap gap-x-3 gap-y-1 text-xs">{MOODS.map((m) => <span key={m.key} className="inline-flex items-center gap-1"><MoodSticker mood={m.key} size={20} />{m.label}</span>)}</div>
        </div>
        <div className="card space-y-3">
          <h2 className="font-semibold text-white">{format(parseISO(sel), 'EEEE, d MMM')}</h2>
          {dayEntries.length === 0 && <p className="muted text-sm">No entries on this day.</p>}
          {dayEntries.map((e) => <Link key={e.id} href={`/diary/${e.id}`} className="block rounded-xl bg-ink-700/60 p-3 hover:bg-ink-700"><div className="flex items-center gap-1 font-medium text-white"><MoodSticker mood={e.mood} size={24} />{e.title || 'Untitled memory'}</div><p className="muted line-clamp-2 text-sm">{stripHtml(e.content)}</p></Link>)}
          <Link href={`/diary/new?date=${sel}`} className="btn-primary w-full"><PenLine size={16} /> Write for this day</Link>
        </div>
      </div>
    </div>
  )
}
