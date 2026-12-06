'use client'
import { useEffect, useState } from 'react'
import EntryCard, { EntryRow } from '@/components/EntryCard'
import { useApp } from '@/components/AppContext'
import { fetchEntries, toggleFavourite } from '@/lib/data'

export default function Favourites() {
  const { user } = useApp()
  const [rows, setRows] = useState<EntryRow[] | null>(null)
  useEffect(() => { fetchEntries({ favourite: true }).then(setRows) }, [])
  async function fav(e: EntryRow) { await toggleFavourite(user.id, e); setRows((r) => r!.filter((x) => x.id !== e.id)) }
  return (
    <div className="space-y-5"><h1 className="text-2xl font-semibold text-white">Favourite memories</h1>
      {rows === null ? <p className="muted">Loading…</p> : rows.length === 0 ? <div className="card muted text-center">Tap the heart on an entry to keep it here.</div>
        : <div className="space-y-3">{rows.map((e) => <EntryCard key={e.id} e={e} onFav={fav} />)}</div>}
    </div>
  )
}
