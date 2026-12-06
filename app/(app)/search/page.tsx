'use client'
import { useEffect, useState } from 'react'
import { Search as S } from 'lucide-react'
import EntryCard, { EntryRow } from '@/components/EntryCard'
import { useApp } from '@/components/AppContext'
import { fetchEntries, fetchTags, toggleFavourite } from '@/lib/data'
import { MOODS } from '@/lib/moods'
import MoodSticker from '@/components/MoodSticker'
import { cx } from '@/lib/utils'

export default function Search() {
  const { user } = useApp()
  const [q, setQ] = useState('')
  const [tag, setTag] = useState('')
  const [mood, setMood] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [tags, setTags] = useState<{ id: string; name: string }[]>([])
  const [rows, setRows] = useState<EntryRow[] | null>(null)

  useEffect(() => { fetchTags().then(setTags); const t = new URLSearchParams(location.search).get('tag'); if (t) setTag(t) }, [])
  useEffect(() => {
    const h = setTimeout(() => fetchEntries({ search: q || undefined, tag: tag || undefined, mood: mood || undefined, from: from || undefined, to: to || undefined }).then(setRows), 250)
    return () => clearTimeout(h)
  }, [q, tag, mood, from, to])
  async function fav(e: EntryRow) { const v = await toggleFavourite(user.id, e); setRows((r) => r!.map((x) => (x.id === e.id ? { ...x, is_favourite: v } : x))) }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-semibold text-white">Search memories</h1>
      <div className="card space-y-3">
        <div className="relative"><S size={16} className="absolute left-3 top-3 text-slate-500" /><input className="input !pl-9" placeholder="Search titles and text…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <div className="grid gap-3 sm:grid-cols-4">
          <select className="input" value={tag} onChange={(e) => setTag(e.target.value)}><option value="">All tags</option>{tags.map((t) => <option key={t.id} value={t.name}>#{t.name}</option>)}</select>
          <div className="relative">
            {mood && <MoodSticker mood={mood} size={28} className="absolute left-2 top-1/2 z-10 -translate-y-1/2" />}
            <select className={cx('input', mood && '!pl-11')} aria-label="Filter by mood" value={mood} onChange={(e) => setMood(e.target.value)}>
              <option value="">Any mood</option>{MOODS.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}
            </select>
          </div>
          <input type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From date" />
          <input type="date" className="input" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To date" />
        </div>
      </div>
      {rows === null ? <p className="muted">Searching…</p> : rows.length === 0 ? <p className="muted">No memories match.</p> : <div className="space-y-3">{rows.map((e) => <EntryCard key={e.id} e={e} onFav={fav} />)}</div>}
    </div>
  )
}
