'use client'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { format, parseISO } from 'date-fns'
import { ArrowLeft, Heart, Pencil } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useApp } from '@/components/AppContext'
import EntryEditor from '@/components/EntryEditor'
import { bgOf, customBackgroundCss, customBackgroundPath, fontCss, moodOf } from '@/lib/moods'
import { sanitizeHtml, cx } from '@/lib/utils'
import { toggleFavourite } from '@/lib/data'
import { StickerTray } from '@/components/StickerPicker'
import MoodSticker from '@/components/MoodSticker'
import { getActiveVault, openDiaryEntry, type StoredEntry } from '@/lib/e2ee'
import { encryptedFileUrl } from '@/lib/e2ee-data'

export default function EntryPage({ params }: { params: { id: string } }) {
  const { user } = useApp()
  const router = useRouter()
  const [e, setE] = useState<any>(null)
  const [imgs, setImgs] = useState<string[]>([])
  const [audio, setAudio] = useState<string | null>(null)
  const [wallpaperUrl, setWallpaperUrl] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const [loadError, setLoadError] = useState('')
  const objectUrls = useRef(new Set<string>())

  async function decryptedFileUrl(bucket: string, path: string | null | undefined) {
    const url = await encryptedFileUrl(bucket, path, getActiveVault(user.id))
    if (url) objectUrls.current.add(url)
    return url
  }

  useEffect(() => () => {
    objectUrls.current.forEach((url) => URL.revokeObjectURL(url))
    objectUrls.current.clear()
  }, [])

  useEffect(() => {
    if (editing) return
    ;(async () => {
      const { data: raw, error } = await createClient().from('diary_entries').select('*, entry_images(id,image_path)').eq('id', params.id).maybeSingle()
      if (error) throw new Error(error.message)
      if (!raw) return router.replace('/diary')
      const key = getActiveVault(user.id)
      const data = await openDiaryEntry(key, raw as unknown as StoredEntry)
      setE(data)
      setWallpaperUrl(null)
      setImgs((await Promise.all((data.entry_images ?? []).map((i) => decryptedFileUrl('entry-images', i.image_path)))).filter(Boolean) as string[])
      setAudio(await decryptedFileUrl('entry-audio', data.audio_path))
      const wallpaperPath = customBackgroundPath(data.background)
      if (wallpaperPath) setWallpaperUrl(await decryptedFileUrl('entry-images', wallpaperPath))
      setLoadError('')
    })().catch((cause) => setLoadError(cause instanceof Error ? cause.message : 'Could not decrypt this diary entry.'))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id, editing, user.id])

  if (editing) return <><button className="btn-ghost mb-4" onClick={() => setEditing(false)}><ArrowLeft size={16} /> Back to entry</button><EntryEditor entryId={params.id} isNew={false} /></>
  if (!e) return loadError ? <p role="alert" className="text-sm text-red-300">{loadError}</p> : <p className="muted">Loading…</p>
  const b = bgOf(e.background); const m = moodOf(e.mood)
  const wallpaperPath = customBackgroundPath(e.background)
  const light = !wallpaperPath && 'light' in b && b.light
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Link href="/diary" className="btn-ghost"><ArrowLeft size={16} /> My Diary</Link>
        <div className="flex gap-2">
          <button className={cx('btn-ghost', e.is_favourite && 'text-pink-400')} onClick={async () => setE({ ...e, is_favourite: await toggleFavourite(user.id, e) })}><Heart size={16} fill={e.is_favourite ? 'currentColor' : 'none'} /></button>
          <button className="btn-primary" onClick={() => setEditing(true)}><Pencil size={16} /> Edit</button>
        </div>
      </div>
      <article className="rounded-2xl border border-white/10 p-6 shadow-xl md:p-10" style={{ background: wallpaperPath && wallpaperUrl ? customBackgroundCss(wallpaperUrl) : b.css, color: light ? '#2b2417' : undefined, fontFamily: fontCss(e.font) }}>
        <div className="mb-2 flex items-center gap-3 text-sm opacity-70"><span>{format(parseISO(e.entry_date), 'EEEE, d MMMM yyyy')}</span>{m && <span className="inline-flex items-center gap-1"><MoodSticker mood={m.key} size={24} />{m.label}</span>}{e.is_draft && <span className="chip">Draft</span>}</div>
        <h1 className="mb-4 text-3xl font-semibold">{e.title || 'Untitled memory'}</h1>
        {e.stickers?.length > 0 && <div className="mb-4"><StickerTray stickers={e.stickers} size="large" /></div>}
        <div className="prose-entry" dangerouslySetInnerHTML={{ __html: sanitizeHtml(e.content) }} />
        {audio && <audio controls src={audio} className="mt-6 w-full" />}
        {imgs.length > 0 && <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3">{imgs.map((u) => /* eslint-disable-next-line @next/next/no-img-element */ <img key={u} src={u} alt="" className="rounded-xl object-cover" />)}</div>}
        <div className="mt-6 flex flex-wrap gap-1.5">{e.entry_tags?.map((t: any) => t.tags && <Link key={t.tags.id} href={`/search?tag=${encodeURIComponent(t.tags.name)}`} className="chip">#{t.tags.name}</Link>)}</div>
      </article>
    </div>
  )
}
