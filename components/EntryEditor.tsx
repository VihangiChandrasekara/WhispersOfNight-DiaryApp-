'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Check, Heart, ImagePlus, Mic, SmilePlus, Square, Sticker, Trash2, X } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useApp } from '@/components/AppContext'
import MoodPicker from '@/components/MoodPicker'
import MoodSticker from '@/components/MoodSticker'
import RichText from '@/components/RichText'
import { BACKGROUNDS, DIARY_FONTS, appFontKey, bgOf, customBackgroundCss, customBackgroundPath, customBackgroundValue, fontCss } from '@/lib/moods'
import StickerPicker, { StickerTray } from '@/components/StickerPicker'
import { cx, sanitizeHtml, syncDailyMood, todayStr } from '@/lib/utils'
import { fetchTags, toggleFavourite } from '@/lib/data'
import { getActiveVault, openDiaryEntry, sealDiaryEntry, type StoredEntry } from '@/lib/e2ee'
import { encryptedFileUrl, uploadEncryptedFile } from '@/lib/e2ee-data'

type Img = { id: string; image_path: string; url: string | null }
type UserWallpaper = { path: string; url: string; name: string }

export default function EntryEditor({ entryId, isNew, initialDate, initialTitle }: { entryId: string; isNew: boolean; initialDate?: string; initialTitle?: string }) {
  const { user, profile, settings } = useApp()
  const router = useRouter()
  const sb = createClient()
  const [loading, setLoading] = useState(!isNew)
  const [loadError, setLoadError] = useState('')
  const [title, setTitle] = useState(initialTitle ?? '')
  const [content, setContent] = useState('')
  const [initialHtml, setInitialHtml] = useState('')
  const [mood, setMood] = useState<string | null>(isNew ? profile?.default_mood ?? null : null)
  const [date, setDate] = useState(initialDate ?? todayStr())
  const [font, setFont] = useState(appFontKey(settings?.font_family))
  const [bg, setBg] = useState('night')
  const [stickers, setStickers] = useState<string[]>([])
  const [showStickerPicker, setShowStickerPicker] = useState(false)
  const [showMoodPicker, setShowMoodPicker] = useState(false)
  const [tags, setTags] = useState<string[]>([])
  const [tagInput, setTagInput] = useState('')
  const [allTags, setAllTags] = useState<{ id: string; name: string }[]>([])
  const [fav, setFav] = useState(false)
  const [isDraft, setIsDraft] = useState(true)
  const [images, setImages] = useState<Img[]>([])
  const [userWallpapers, setUserWallpapers] = useState<UserWallpaper[]>([])
  const [wallpaperBusy, setWallpaperBusy] = useState(false)
  const [wallpaperError, setWallpaperError] = useState('')
  const [audioPath, setAudioPath] = useState<string | null>(null)
  const [audioUrl, setAudioUrl] = useState<string | null>(null)
  const [recording, setRecording] = useState(false)
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [dirty, setDirty] = useState(false)
  const [exists, setExists] = useState(!isNew)
  const recorder = useRef<MediaRecorder | null>(null)
  const chunks = useRef<Blob[]>([])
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
    document.documentElement.dataset.entryEditor = 'true'
    return () => { delete document.documentElement.dataset.entryEditor }
  }, [])

  useEffect(() => {
    let active = true
    ;(async () => {
      const client = createClient()
      const folder = `${user.id}/wallpapers`
      const { data, error } = await client.storage.from('entry-images').list(folder, {
        limit: 100,
        sortBy: { column: 'created_at', order: 'desc' },
      })
      if (!active) return
      if (error) { setWallpaperError(error.message); return }
      const wallpapers = await Promise.all((data ?? []).filter((file) => file.id).map(async (file) => {
        const path = `${folder}/${file.name}`
        try {
          const url = await decryptedFileUrl('entry-images', path)
          if (!url) return null
          return {
            path,
            url,
            name: file.name.replace(/^[\da-f-]{36}-/i, '').replace(/\.[^.]+$/, '').replace(/[-_]/g, ' '),
          }
        } catch (cause) {
          if (active) setWallpaperError(cause instanceof Error ? cause.message : 'Could not decrypt a wallpaper.')
          return null
        }
      }))
      if (active) setUserWallpapers(wallpapers.filter((wallpaper): wallpaper is UserWallpaper => wallpaper !== null))
    })()
    return () => { active = false }
  }, [user.id])

  // Load existing entry
  useEffect(() => {
    fetchTags().then(setAllTags).catch((cause) => setWallpaperError(cause instanceof Error ? cause.message : 'Could not load diary tags.'))
    if (isNew) return
    ;(async () => {
      const { data: raw, error } = await sb.from('diary_entries').select('*, entry_images(id,image_path)').eq('id', entryId).maybeSingle()
      if (error) throw new Error(error.message)
      if (!raw) { router.replace('/diary'); return }
      const data = await openDiaryEntry(getActiveVault(user.id), raw as unknown as StoredEntry)
      setTitle(data.title); setContent(data.content); setInitialHtml(sanitizeHtml(data.content)); setMood(data.mood); setDate(data.entry_date)
      setFont(data.font ?? appFontKey(settings?.font_family)); setBg(data.background ?? 'night'); setStickers(data.stickers ?? []); setFav(data.is_favourite); setIsDraft(data.is_draft)
      setTags(data.tags); setAudioPath(data.audio_path)
      setImages(await Promise.all((data.entry_images ?? []).map(async (i) => ({ ...i, url: await decryptedFileUrl('entry-images', i.image_path) }))))
      if (data.audio_path) setAudioUrl(await decryptedFileUrl('entry-audio', data.audio_path))
      setLoading(false)
    })().catch((cause) => {
      setLoadError(cause instanceof Error ? cause.message : 'Could not decrypt this diary entry.')
      setLoading(false)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const save = useCallback(async (draft: boolean) => {
    setStatus('saving')
    try {
      const sealed = await sealDiaryEntry(getActiveVault(user.id), {
        id: entryId, user_id: user.id, title, content, mood, entry_date: date,
        is_favourite: fav, is_draft: draft, font, background: bg, stickers, audio_path: audioPath, tags,
      })
      const { error } = await sb.from('diary_entries').upsert({ id: entryId, user_id: user.id, ...sealed })
      if (error) throw new Error(error.message)
      const { error: tagsError } = await sb.from('entry_tags').delete().eq('entry_id', entryId)
      if (tagsError) throw new Error(tagsError.message)
      await syncDailyMood(user.id, date, mood)
      setExists(true); setIsDraft(draft); setStatus('saved'); setDirty(false)
      return true
    } catch (cause) {
      setStatus('error')
      setWallpaperError(cause instanceof Error ? cause.message : 'Could not encrypt or save this entry.')
      return false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entryId, user.id, title, content, mood, date, font, bg, stickers, tags, audioPath, fav])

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

  async function ensureRow() { return exists || await save(true) }
  async function persistAudioPath(path: string | null) {
    const sealed = await sealDiaryEntry(getActiveVault(user.id), {
      id: entryId, user_id: user.id, title, content, mood, entry_date: date,
      is_favourite: fav, is_draft: isDraft, font, background: bg, stickers, audio_path: path, tags,
    })
    const { error } = await sb.from('diary_entries').upsert({ id: entryId, user_id: user.id, ...sealed })
    if (error) throw new Error(error.message)
    await syncDailyMood(user.id, date, mood)
    setAudioPath(path)
    setAudioUrl(path ? await decryptedFileUrl('entry-audio', path) : null)
    setExists(true)
    setDirty(false)
    setStatus('saved')
  }
  async function addCustomWallpaper(file: File | null) {
    if (!file) return
    setWallpaperError('')
    if (!file.type.startsWith('image/') || file.size > 8 * 1024 * 1024) {
      setWallpaperError('Choose an image file no larger than 8 MB.')
      return
    }
    setWallpaperBusy(true)
    const path = `${user.id}/wallpapers/${crypto.randomUUID()}`
    try {
      const encryptedPath = await uploadEncryptedFile('entry-images', path, file, getActiveVault(user.id))
      const url = await decryptedFileUrl('entry-images', encryptedPath)
      if (!url) throw new Error('Could not open the uploaded wallpaper.')
      const wallpaper = { path: encryptedPath, url, name: file.name.replace(/\.[^.]+$/, '') }
      setUserWallpapers((current) => [wallpaper, ...current])
      touch(setBg)(customBackgroundValue(encryptedPath))
    } catch (cause) {
      setWallpaperError(cause instanceof Error ? cause.message : 'Could not encrypt this wallpaper.')
      setWallpaperBusy(false)
      return
    }
    setWallpaperBusy(false)
  }
  async function upload(files: FileList | null) {
    const selectedFiles = Array.from(files ?? [])
    if (!selectedFiles.length) return
    if (!(await ensureRow())) {
      alert('Save the diary entry before adding photos.')
      return
    }
    for (const f of selectedFiles) {
      if (!f.type.startsWith('image/') || f.size > 8 * 1024 * 1024) { alert(`${f.name}: images only, max 8 MB.`); continue }
      try {
        const path = `${user.id}/${entryId}/${crypto.randomUUID()}`
        const encryptedPath = await uploadEncryptedFile('entry-images', path, f, getActiveVault(user.id))
        const { data, error } = await sb.from('entry_images').insert({ entry_id: entryId, user_id: user.id, image_path: encryptedPath }).select().single()
        if (error) throw new Error(error.message)
        const url = await decryptedFileUrl('entry-images', encryptedPath)
        setImages((current) => [...current, { ...data, url }])
      } catch (cause) {
        alert(cause instanceof Error ? cause.message : 'Could not encrypt or upload this photo.')
      }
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
        if (!(await ensureRow())) return
        const path = `${user.id}/${entryId}/${crypto.randomUUID()}`
        try {
          const encryptedPath = await uploadEncryptedFile('entry-audio', path, blob, getActiveVault(user.id))
          const previousPath = audioPath
          await persistAudioPath(encryptedPath)
          if (previousPath) {
            const { error } = await sb.storage.from('entry-audio').remove([previousPath])
            if (error) setWallpaperError(`Voice note saved, but the previous encrypted copy could not be removed: ${error.message}`)
          }
        } catch (cause) {
          alert(cause instanceof Error ? cause.message : 'Could not encrypt or upload the voice note.')
        }
      }
      mr.start(); recorder.current = mr; setRecording(true)
    } catch { alert('Microphone access was denied or is unavailable.') }
  }
  async function removeAudio() {
    const previousPath = audioPath
    try {
      await persistAudioPath(null)
      if (previousPath) {
        const { error } = await sb.storage.from('entry-audio').remove([previousPath])
        if (error) setWallpaperError(`Voice note removed, but its encrypted copy could not be deleted: ${error.message}`)
      }
    } catch (cause) {
      setWallpaperError(cause instanceof Error ? cause.message : 'Could not remove the voice note.')
    }
  }

  if (loading) return <p className="muted">Loading entry…</p>
  if (loadError) return <div className="space-y-3"><p role="alert" className="text-sm text-red-300">{loadError}</p><button type="button" className="btn-ghost" onClick={() => router.push('/diary')}>Return to diary</button></div>
  const b = bgOf(bg)
  const selectedWallpaperPath = customBackgroundPath(bg)
  const selectedWallpaper = userWallpapers.find((wallpaper) => wallpaper.path === selectedWallpaperPath)
  const parsedDate = new Date(`${date}T00:00:00`)
  const dateDay = date.slice(8)
  const monthYear = parsedDate.toLocaleDateString(undefined, { month: 'short', year: 'numeric' })
  const weekday = parsedDate.toLocaleDateString(undefined, { weekday: 'long' })
  return (
    <div className="writer-page mx-auto w-full max-w-4xl space-y-4 pb-6">
      <header className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <button type="button" aria-label="Back to diary" className="btn-ghost !px-3" onClick={() => router.push('/diary')}><ArrowLeft size={18} /><span className="hidden sm:inline">Diary</span></button>
          <span className="muted truncate text-xs sm:text-sm">{status === 'saving' ? 'Saving…' : status === 'saved' ? (isDraft ? 'Draft saved' : 'Saved') : status === 'error' ? 'Save failed' : isNew ? 'New entry' : 'Edit entry'}</span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {exists && <button type="button" aria-label={fav ? 'Remove favourite' : 'Add favourite'} className={cx('btn-ghost !px-2.5', fav && 'text-pink-400')} onClick={async () => setFav(await toggleFavourite(user.id, { id: entryId, is_favourite: fav }))}><Heart size={17} fill={fav ? 'currentColor' : 'none'} /></button>}
          {!isNew && <button type="button" aria-label="Delete entry" className="btn-danger !px-2.5" onClick={remove}><Trash2 size={17} /></button>}
          <button type="button" className="btn-ghost !px-2.5 sm:!px-4" onClick={() => save(true)}>Draft</button>
          <button type="button" className="btn-primary !px-3 sm:!px-4" onClick={publish}><Check size={17} /><span className="hidden sm:inline">Save entry</span><span className="sm:hidden">Save</span></button>
        </div>
      </header>
      {wallpaperError && <p role="alert" className="rounded-lg bg-red-500/10 p-3 text-sm text-red-200">{wallpaperError}</p>}

      <section className="writer-sheet relative rounded-2xl border border-white/10 p-4 shadow-xl sm:rounded-3xl sm:p-6" style={{ background: selectedWallpaper ? customBackgroundCss(selectedWallpaper.url) : b.css, color: !selectedWallpaperPath && 'light' in b && b.light ? '#2b2417' : undefined }}>
        <div className="mb-7 flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="text-4xl font-semibold leading-none">{dateDay}</span>
            <div className="flex flex-col">
              <span className="text-sm font-medium">{monthYear}</span>
              <span className="text-sm opacity-70">{weekday}</span>
              <input aria-label="Entry date" type="date" className="writer-date mt-1" value={date} max={todayStr()} onChange={(e) => touch(setDate)(e.target.value)} />
            </div>
          </div>
          <div className="relative">
            <button type="button" aria-label="Choose your mood" aria-expanded={showMoodPicker} onClick={() => setShowMoodPicker((open) => !open)} className="flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-black/15 transition hover:bg-white/10">
              {mood ? <MoodSticker mood={mood} size={34} /> : <SmilePlus size={26} />}
            </button>
            {showMoodPicker && (
              <div className="absolute right-0 top-full z-30 mt-3 w-[min(22rem,calc(100vw-2rem))] rounded-2xl border border-white/15 bg-ink-900 p-4 shadow-2xl">
                <h2 className="mb-3 font-semibold">How are you feeling?</h2>
                <MoodPicker value={mood} onChange={(value) => { touch(setMood)(value); setShowMoodPicker(false) }} />
              </div>
            )}
          </div>
        </div>

        <input className="writer-title mb-4 w-full bg-transparent text-2xl font-semibold outline-none placeholder:opacity-45 sm:text-3xl" placeholder="Title" value={title} onChange={(e) => touch(setTitle)(e.target.value)} style={{ fontFamily: fontCss(font) }} />
        {stickers.length > 0 && <div className="mb-4"><StickerTray stickers={stickers} onRemove={(index) => touch(setStickers)(stickers.filter((_, i) => i !== index))} /></div>}
        <RichText html={initialHtml} onChange={(h) => { setContent(h); setDirty(true) }} fontFamily={fontCss(font)} light={'light' in b && !!b.light} />

        <div className="writer-actions mt-3 flex items-center justify-between gap-2 border-t border-white/10 pt-3">
          <button type="button" className="writer-action" aria-expanded={showStickerPicker} onClick={() => setShowStickerPicker((open) => !open)}><Sticker size={18} /><span>Stickers</span></button>
          <label className="writer-action cursor-pointer"><ImagePlus size={18} /><span>Photo</span><input type="file" accept="image/*" multiple hidden onChange={(e) => { void upload(e.target.files); e.target.value = '' }} /></label>
          <button type="button" className={cx('writer-action', recording && 'text-red-300')} onClick={toggleRec}>{recording ? <Square size={18} /> : <Mic size={18} />}<span>{recording ? 'Stop' : 'Voice'}</span></button>
        </div>
        {showStickerPicker && <div className="mt-3"><StickerPicker selectedCount={stickers.length} onSelect={(sticker) => touch(setStickers)([...stickers, sticker].slice(0, 12))} /></div>}
        {audioUrl && <div className="mt-3 flex items-center gap-2"><audio controls src={audioUrl} className="h-10 min-w-0 flex-1" /><button type="button" aria-label="Remove voice note" className="btn-danger !px-3" onClick={removeAudio}><Trash2 size={15} /></button></div>}
        {images.length > 0 && <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">{images.map((i) => (
          <div key={i.id} className="group relative aspect-square overflow-hidden rounded-xl bg-ink-700">
            {i.url && /* eslint-disable-next-line @next/next/no-img-element */ <img src={i.url} alt="" className="h-full w-full object-cover" />}
            <button type="button" aria-label="Remove photo" onClick={() => removeImage(i)} className="absolute right-1 top-1 rounded-full bg-black/60 p-1 text-white opacity-100 sm:opacity-0 sm:group-hover:opacity-100"><X size={14} /></button>
          </div>
        ))}</div>}
      </section>

      <details className="card">
        <summary className="cursor-pointer font-medium">Entry options - tags, font and theme</summary>
        <div className="mt-4 grid gap-5 lg:grid-cols-2">
          <div className="space-y-3">
            <span className="label">Tags</span>
            <div className="flex flex-wrap gap-1.5">{tags.map((t) => <span key={t} className="chip">#{t}<button type="button" aria-label={`Remove tag ${t}`} onClick={() => touch(setTags)(tags.filter((x) => x !== t))}><X size={12} /></button></span>)}</div>
            <div className="flex gap-2"><input className="input" list="tag-list" placeholder="Add a tag and press Enter" value={tagInput} onChange={(e) => setTagInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addTag() } }} /><button type="button" className="btn-ghost" onClick={addTag}>Add</button></div>
            <datalist id="tag-list">{allTags.map((t) => <option key={t.id} value={t.name} />)}</datalist>
          </div>
          <div className="space-y-3">
            <span className="label">Writing font</span>
            <div className="flex flex-wrap gap-2">{DIARY_FONTS.map((f) => <button key={f.key} type="button" onClick={() => touch(setFont)(f.key)} style={{ fontFamily: f.css }} className={cx('rounded-lg border px-3 py-1.5 text-sm', font === f.key ? 'border-lav-400 bg-lav-500/20' : 'border-ink-600')}>{f.label}</button>)}</div>
          </div>
          <div className="space-y-3 lg:col-span-2">
            <span className="label">Page wallpaper</span>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">{BACKGROUNDS.map((theme) => (
              <button key={theme.key} type="button" aria-label={`Use ${theme.label} wallpaper`} aria-pressed={bg === theme.key}
                onClick={() => touch(setBg)(theme.key)} title={theme.label} style={{ background: theme.preview }}
                className={cx('relative h-20 overflow-hidden rounded-xl border-2 text-left transition', bg === theme.key ? 'border-lav-300 ring-2 ring-lav-400/40' : 'border-white/15 hover:border-lav-300/70')}>
                <span className="absolute inset-x-0 bottom-0 bg-black/50 px-2 py-1 text-xs font-medium text-white">{theme.label}</span>
              </button>
            ))}</div>
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-medium">Your wallpapers</span>
                <label className={cx('btn-ghost cursor-pointer !px-3 !py-1.5 text-sm', wallpaperBusy && 'pointer-events-none opacity-60')}>
                  {wallpaperBusy ? 'Uploading…' : 'Add your own'}
                  <input type="file" accept="image/*" hidden disabled={wallpaperBusy} onChange={(e) => { void addCustomWallpaper(e.target.files?.[0] ?? null); e.currentTarget.value = '' }} />
                </label>
              </div>
              {userWallpapers.length > 0 && (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
                  {userWallpapers.map((wallpaper) => (
                    <button key={wallpaper.path} type="button" aria-label={`Use ${wallpaper.name} wallpaper`} aria-pressed={selectedWallpaperPath === wallpaper.path}
                      onClick={() => touch(setBg)(customBackgroundValue(wallpaper.path))}
                      className={cx('relative h-20 overflow-hidden rounded-xl border-2 text-left transition', selectedWallpaperPath === wallpaper.path ? 'border-lav-300 ring-2 ring-lav-400/40' : 'border-white/15 hover:border-lav-300/70')}
                      style={{ background: `url("${wallpaper.url}") center/cover` }}>
                      <span className="absolute inset-x-0 bottom-0 truncate bg-black/55 px-2 py-1 text-xs font-medium text-white">{wallpaper.name}</span>
                    </button>
                  ))}
                </div>
              )}
              {wallpaperBusy && <p role="status" className="muted text-xs">Uploading wallpaper…</p>}
              {wallpaperError && <p role="alert" className="text-xs text-red-300">{wallpaperError}</p>}
            </div>
          </div>
        </div>
      </details>
    </div>
  )
}
