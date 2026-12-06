'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Check, Heart, ImagePlus, Mic, Square, Sticker, Trash2, X } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useApp } from '@/components/AppContext'
import MoodPicker from '@/components/MoodPicker'
import RichText from '@/components/RichText'
import { BACKGROUNDS, DIARY_FONTS, bgOf, fontCss } from '@/lib/moods'
import StickerPicker, { StickerTray } from '@/components/StickerPicker'
import { cx, sanitizeHtml, signedUrl, syncDailyMood, todayStr } from '@/lib/utils'
import { fetchTags, toggleFavourite } from '@/lib/data'

type Img = { id: string; image_path: string; url: string | null }

export default function EntryEditor({ entryId, isNew, initialDate, initialTitle }: { entryId: string; isNew: boolean; initialDate?: string; initialTitle?: string }) {
  const { user, profile, settings } = useApp()
  const router = useRouter()
  const sb = createClient()
  const [loading, setLoading] = useState(!isNew)
  const [title, setTitle] = useState(initialTitle ?? '')
  const [content, setContent] = useState('')
  const [initialHtml, setInitialHtml] = useState('')
  const [mood, setMood] = useState<string | null>(isNew ? profile?.default_mood ?? null : null)
  const [date, setDate] = useState(initialDate ?? todayStr())
  const [font, setFont] = useState(settings?.font_family ?? 'lora')
  const [bg, setBg] = useState('night')
  const [stickers, setStickers] = useState<string[]>([])
  const [showStickerPicker, setShowStickerPicker] = useState(false)
  const [tags, setTags] = useState<string[]>([])
  const [tagInput, setTagInput] = useState('')
  const [allTags, setAllTags] = useState<{ id: string; name: string }[]>([])
  const [fav, setFav] = useState(false)
  const [isDraft, setIsDraft] = useState(true)
  const [images, setImages] = useState<Img[]>([])
  const [audioPath, setAudioPath] = useState<string | null>(null)
  const [audioUrl, setAudioUrl] = useState<string | null>(null)
  const [recording, setRecording] = useState(false)
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [dirty, setDirty] = useState(false)
  const [exists, setExists] = useState(!isNew)
  const recorder = useRef<MediaRecorder | null>(null)
  const chunks = useRef<Blob[]>([])

  // Load existing entry
  useEffect(() => {
    fetchTags().then(setAllTags)
    if (isNew) return
    ;(async () => {
      const { data } = await sb.from('diary_entries').select('*, entry_tags(tags(id,name)), entry_images(id,image_path)').eq('id', entryId).maybeSingle()
      if (!data) { router.replace('/diary'); return }
      setTitle(data.title); setContent(data.content); setInitialHtml(sanitizeHtml(data.content)); setMood(data.mood); setDate(data.entry_date)
      setFont(data.font ?? settings?.font_family ?? 'lora'); setBg(data.background ?? 'night'); setStickers(data.stickers ?? []); setFav(data.is_favourite); setIsDraft(data.is_draft)
      setTags((data.entry_tags ?? []).map((t: any) => t.tags?.name).filter(Boolean)); setAudioPath(data.audio_path)
      setImages(await Promise.all((data.entry_images ?? []).map(async (i: any) => ({ ...i, url: await signedUrl('entry-images', i.image_path) }))))
      if (data.audio_path) setAudioUrl(await signedUrl('entry-audio', data.audio_path))
      setLoading(false)
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const save = useCallback(async (draft: boolean) => {
    setStatus('saving')
    const payload = { id: entryId, user_id: user.id, title, content, mood, entry_date: date, is_draft: draft, font, background: bg, stickers, audio_path: audioPath }
    const { error } = await sb.from('diary_entries').upsert(payload)
    if (error) { setStatus('error'); return false }
    setExists(true); setIsDraft(draft)
    // tags: upsert names, then replace links
    if (tags.length) await sb.from('tags').upsert(tags.map((name) => ({ user_id: user.id, name })), { onConflict: 'user_id,name' })
    const { data: rows } = await sb.from('tags').select('id,name').in('name', tags.length ? tags : ['\u0000'])
    await sb.from('entry_tags').delete().eq('entry_id', entryId)
    if (rows?.length) await sb.from('entry_tags').insert(rows.map((t) => ({ entry_id: entryId, tag_id: t.id })))
    if (mood) await syncDailyMood(user.id, date, mood)
    setStatus('saved'); setDirty(false)
    return true
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entryId, user.id, title, content, mood, date, font, bg, stickers, tags, audioPath])

  // Autosave as draft (only while the entry is still a draft, or edits to a published entry)
  useEffect(() => {
    if (!dirty || loading) return
    if (!title && !content.replace(/<[^>]*>/g, '').trim()) return
    const t = setTimeout(() => save(isDraft), 2000)
    return () => clearTimeout(t)
  }, [dirty, title, content, mood, date, font, bg, stickers, tags, audioPath, isDraft, loading, save])

  const touch = <T,>(setter: (v: T) => void) => (v: T) => { setter(v); setDirty(true) }

  async function publish() { if (await save(false)) router.push(`/diary/${entryId}`) }
  async function remove() {
    if (!confirm('Delete this entry permanently?')) return
    const paths = images.map((i) => i.image_path)
    if (paths.length) await sb.storage.from('entry-images').remove(paths)
    if (audioPath) await sb.storage.from('entry-audio').remove([audioPath])
    await sb.from('diary_entries').delete().eq('id', entryId)
    router.replace('/diary')
  }
  function addTag() {
    const t = tagInput.trim().toLowerCase().replace(/^#/, '')
    if (t && !tags.includes(t)) { setTags([...tags, t]); setDirty(true) }
    setTagInput('')
  }

  async function ensureRow() { if (!exists) await save(true) }
  async function upload(files: FileList | null) {
    if (!files?.length) return
    await ensureRow()
    for (const f of Array.from(files)) {
      if (!f.type.startsWith('image/') || f.size > 8 * 1024 * 1024) { alert(`${f.name}: images only, max 8 MB.`); continue }
      const path = `${user.id}/${entryId}/${crypto.randomUUID()}-${f.name.replace(/[^\w.-]/g, '_')}`
      const { error } = await sb.storage.from('entry-images').upload(path, f)
      if (error) { alert(error.message); continue }
      const { data } = await sb.from('entry_images').insert({ entry_id: entryId, user_id: user.id, image_path: path }).select().single()
      if (data) setImages((p) => [...p, { ...data, url: null }])
      const url = await signedUrl('entry-images', path)
      setImages((p) => p.map((i) => (i.image_path === path ? { ...i, url } : i)))
    }
  }
  async function removeImage(i: Img) {
    await sb.storage.from('entry-images').remove([i.image_path])
    await sb.from('entry_images').delete().eq('id', i.id)
    setImages((p) => p.filter((x) => x.id !== i.id))
  }

  async function toggleRec() {
    if (recording) { recorder.current?.stop(); return }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mr = new MediaRecorder(stream)
      chunks.current = []
      mr.ondataavailable = (e) => chunks.current.push(e.data)
      mr.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop())
        setRecording(false)
        const blob = new Blob(chunks.current, { type: mr.mimeType || 'audio/webm' })
        await ensureRow()
        const ext = (mr.mimeType || 'audio/webm').includes('mp4') ? 'm4a' : 'webm'
        const path = `${user.id}/${entryId}/voice-${Date.now()}.${ext}`
        const { error } = await sb.storage.from('entry-audio').upload(path, blob, { contentType: blob.type })
        if (error) return alert(error.message)
        if (audioPath) await sb.storage.from('entry-audio').remove([audioPath])
        setAudioPath(path); setDirty(true); setAudioUrl(await signedUrl('entry-audio', path))
      }
      mr.start(); recorder.current = mr; setRecording(true)
    } catch { alert('Microphone access was denied or is unavailable.') }
  }
  async function removeAudio() {
    if (audioPath) await sb.storage.from('entry-audio').remove([audioPath])
    setAudioPath(null); setAudioUrl(null); setDirty(true)
  }

  if (loading) return <p className="muted">Loading entry…</p>
  const b = bgOf(bg)
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-white">{isNew ? 'New memory' : 'Edit memory'}</h1>
        <div className="flex items-center gap-2 text-sm">
          <span className="muted">{status === 'saving' ? 'Saving…' : status === 'saved' ? (isDraft ? 'Draft saved' : 'Saved') : status === 'error' ? 'Save failed' : ''}</span>
          {exists && <button className={cx('btn-ghost', fav && 'text-pink-400')} onClick={async () => setFav(await toggleFavourite(user.id, { id: entryId, is_favourite: fav }))}><Heart size={16} fill={fav ? 'currentColor' : 'none'} /></button>}
          {!isNew && <button className="btn-danger" onClick={remove}><Trash2 size={16} /></button>}
          <button className="btn-ghost" onClick={() => save(true)}>Save draft</button>
          <button className="btn-primary" onClick={publish}><Check size={16} /> Save entry</button>
        </div>
      </div>

      <div className="rounded-2xl border border-white/10 p-5 shadow-xl" style={{ background: b.css, color: 'light' in b && b.light ? '#2b2417' : undefined }}>
        <div className="mb-3 flex flex-wrap gap-3">
          <input type="date" className="input !w-auto" value={date} max={todayStr()} onChange={(e) => touch(setDate)(e.target.value)} />
          <input className="input flex-1 !bg-transparent text-lg font-semibold" placeholder="Title" value={title} onChange={(e) => touch(setTitle)(e.target.value)} style={{ fontFamily: fontCss(font) }} />
        </div>
        {stickers.length > 0 && <div className="mb-3"><StickerTray stickers={stickers} onRemove={(index) => touch(setStickers)(stickers.filter((_, i) => i !== index))} /></div>}
        <RichText html={initialHtml} onChange={(h) => { setContent(h); setDirty(true) }} fontFamily={fontCss(font)} light={'light' in b && !!b.light} />
        <div className="mt-3">
          <button type="button" className="btn-ghost" aria-expanded={showStickerPicker} onClick={() => setShowStickerPicker((open) => !open)}>
            <Sticker size={16} /> {showStickerPicker ? 'Hide stickers' : 'Add stickers'}
          </button>
          {showStickerPicker && <div className="mt-3"><StickerPicker selectedCount={stickers.length} onSelect={(sticker) => touch(setStickers)([...stickers, sticker].slice(0, 12))} /></div>}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="card space-y-3"><span className="label">How are you feeling?</span><MoodPicker value={mood} onChange={touch(setMood)} /></div>
        <div className="card space-y-3">
          <span className="label">Tags</span>
          <div className="flex flex-wrap gap-1.5">{tags.map((t) => <span key={t} className="chip">#{t}<button onClick={() => touch(setTags)(tags.filter((x) => x !== t))}><X size={12} /></button></span>)}</div>
          <div className="flex gap-2"><input className="input" list="tag-list" placeholder="Add a tag and press Enter" value={tagInput} onChange={(e) => setTagInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addTag() } }} /><button className="btn-ghost" onClick={addTag}>Add</button></div>
          <datalist id="tag-list">{allTags.map((t) => <option key={t.id} value={t.name} />)}</datalist>
        </div>
        <div className="card space-y-3">
          <span className="label">Look &amp; feel</span>
          <div className="flex flex-wrap gap-2">{DIARY_FONTS.map((f) => <button key={f.key} onClick={() => touch(setFont)(f.key)} style={{ fontFamily: f.css }} className={cx('rounded-lg border px-3 py-1.5 text-sm', font === f.key ? 'border-lav-400 bg-lav-500/20' : 'border-ink-600')}>{f.label}</button>)}</div>
          <div>
            <span className="label">Theme</span>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {BACKGROUNDS.map((theme) => (
                <button key={theme.key} type="button" aria-label={`Use ${theme.label} theme`} aria-pressed={bg === theme.key}
                  onClick={() => touch(setBg)(theme.key)} title={theme.label}
                  style={{ background: theme.preview }}
                  className={cx('relative h-20 overflow-hidden rounded-xl border-2 text-left transition', bg === theme.key ? 'border-lav-300 ring-2 ring-lav-400/40' : 'border-white/15 hover:border-lav-300/70')}>
                  <span className="absolute inset-x-0 bottom-0 bg-black/50 px-2 py-1 text-xs font-medium text-white">{theme.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="card space-y-3">
          <span className="label">Photos &amp; voice note</span>
          <div className="flex flex-wrap gap-2">
            <label className="btn-ghost cursor-pointer"><ImagePlus size={16} /> Add photos<input type="file" accept="image/*" multiple hidden onChange={(e) => { upload(e.target.files); e.target.value = '' }} /></label>
            <button className={cx('btn-ghost', recording && 'border-red-400 text-red-300')} onClick={toggleRec}>{recording ? <><Square size={14} /> Stop recording</> : <><Mic size={16} /> Record voice note</>}</button>
          </div>
          {audioUrl && <div className="flex items-center gap-2"><audio controls src={audioUrl} className="h-10 flex-1" /><button className="btn-danger" onClick={removeAudio}><Trash2 size={14} /></button></div>}
          <div className="grid grid-cols-3 gap-2">
            {images.map((i) => (
              <div key={i.id} className="group relative aspect-square overflow-hidden rounded-xl bg-ink-700">
                {i.url && /* eslint-disable-next-line @next/next/no-img-element */ <img src={i.url} alt="" className="h-full w-full object-cover" />}
                <button onClick={() => removeImage(i)} className="absolute right-1 top-1 rounded-full bg-black/60 p-1 opacity-0 group-hover:opacity-100"><X size={14} /></button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
