'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { PenLine } from 'lucide-react'
import EntryCard, { EntryRow } from '@/components/EntryCard'
import { useApp } from '@/components/AppContext'
import { fetchEntries, toggleFavourite } from '@/lib/data'

export default function Diary() {
  const { user } = useApp()
  const [rows, setRows] = useState<EntryRow[] | null>(null)
  const [drafts, setDrafts] = useState(false)
  useEffect(() => { fetchEntries().then(setRows) }, [])
  const shown = (rows ?? []).filter((r) => (drafts ? r.is_draft : true))
  async function fav(e: EntryRow) { const v = await toggleFavourite(user.id, e); setRows((r) => r!.map((x) => (x.id === e.id ? { ...x, is_favourite: v } : x))) }
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between"><h1 className="text-2xl font-semibold text-white">My Diary</h1>
        <div className="flex items-center gap-3"><label className="muted flex items-center gap-2 text-sm"><input type="checkbox" checked={drafts} onChange={(e) => setDrafts(e.target.checked)} /> Drafts only</label>
          <Link href="/diary/new" className="btn-primary"><PenLine size={16} /> New</Link></div></div>
      {rows === null ? <p className="muted">Loading…</p> : shown.length === 0 ? (
        <div className="card text-center"><p className="muted mb-3">No entries yet. Your first memory is waiting.</p><Link href="/diary/new" className="btn-primary">Write your first entry</Link></div>
      ) : <div className="space-y-3">{shown.map((e) => <EntryCard key={e.id} e={e} onFav={fav} />)}</div>}
    </div>
  )
}
