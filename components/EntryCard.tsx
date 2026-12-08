'use client'
import Link from 'next/link'
import { format, parseISO } from 'date-fns'
import { Heart } from 'lucide-react'
import { moodOf } from '@/lib/moods'
import { stripHtml, cx } from '@/lib/utils'
import { StickerTray } from '@/components/StickerPicker'
import MoodSticker from '@/components/MoodSticker'

export type EntryRow = {
  id: string; title: string; content: string; mood: string | null; entry_date: string
  is_favourite: boolean; is_draft: boolean; stickers: string[] | null
  font?: string | null; background?: string | null; audio_path?: string | null
  entry_tags?: { tags: { id: string; name: string } | null }[]
}

export default function EntryCard({ e, onFav }: { e: EntryRow; onFav?: (e: EntryRow) => void }) {
  const m = moodOf(e.mood)
  const text = stripHtml(e.content)
  return (
    <div className="card flex gap-3 transition hover:border-lav-400/40">
      <div aria-hidden="true" className="entry-thumbnail flex h-14 w-14 shrink-0 items-center justify-center rounded-xl"><MoodSticker mood={m?.key ?? 'calm'} size={40} /></div>
      <div className="flex min-w-0 flex-1 items-start justify-between gap-3">
        <Link href={`/diary/${e.id}`} className="min-w-0 flex-1">
          <div className="muted mb-1 flex items-center gap-2 text-xs">
            <span>{format(parseISO(e.entry_date), 'EEE, d MMM yyyy')}</span>
            {e.is_draft && <span className="chip">Draft</span>}
          </div>
          <h3 className="truncate text-lg font-semibold text-white">{e.title || 'Untitled memory'}</h3>
          <p className="muted mt-1 line-clamp-2 text-sm">{text || 'No text yet…'}</p>
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {e.stickers?.length ? <StickerTray stickers={e.stickers.slice(0, 4)} size="small" /> : null}
            {e.entry_tags?.map((t) => t.tags && <span key={t.tags.id} className="chip">#{t.tags.name}</span>)}
          </div>
        </Link>
        {onFav && (
          <button onClick={() => onFav(e)} aria-label="Toggle favourite" className={cx('rounded-full p-2', e.is_favourite ? 'text-pink-400' : 'muted hover:text-pink-300')}>
            <Heart size={18} fill={e.is_favourite ? 'currentColor' : 'none'} />
          </button>
        )}
      </div>
    </div>
  )
}
