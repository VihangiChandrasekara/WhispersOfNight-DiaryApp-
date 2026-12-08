import { createClient } from '@/lib/supabase/client'
import {
  decryptStoredValue,
  encryptJson,
  encryptedFileSourcePath,
  openFileBlob,
  sealDiaryEntry,
  sealFileBlob,
  type DiaryEntryPrivate,
} from '@/lib/e2ee'

const HIDDEN_DATE = '1970-01-01'

type MigrationProgress = (done: number, total: number) => void

async function listUserWallpaperPaths(userId: string) {
  const sb = createClient()
  const paths: string[] = []
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await sb.storage.from('entry-images').list(`${userId}/wallpapers`, {
      limit: 1000,
      offset,
      sortBy: { column: 'name', order: 'asc' },
    })
    if (error) throw new Error(`Could not read custom wallpapers for encryption: ${error.message}`)
    const files = (data ?? []).filter((file) => file.id)
    paths.push(...files.map((file) => `${userId}/wallpapers/${file.name}`))
    if (files.length < 1000) return paths
  }
}

async function encryptFileIfNeeded(bucket: string, path: string, key: CryptoKey) {
  const storage = createClient().storage.from(bucket)
  if (path.endsWith('.enc')) {
    const { data: encryptedFile, error } = await storage.download(path)
    if (error || !encryptedFile) throw new Error(`Could not verify an encrypted attachment: ${error?.message ?? path}`)
    await openFileBlob(key, encryptedFile, `attachment:${bucket}:${encryptedFileSourcePath(path)}`)
    return path
  }
  const { data: file, error: downloadError } = await storage.download(path)
  const nextPath = `${path}.enc`
  if (downloadError || !file) {
    const { data: encryptedFile, error: encryptedError } = await storage.download(nextPath)
    if (encryptedError || !encryptedFile) throw new Error(`Could not download an existing attachment: ${downloadError?.message ?? encryptedError?.message ?? path}`)
    await openFileBlob(key, encryptedFile, `attachment:${bucket}:${path}`)
    return nextPath
  }
  const encryptedFile = await sealFileBlob(key, file, `attachment:${bucket}:${path}`)
  const { error: uploadError } = await storage.upload(nextPath, encryptedFile, {
    contentType: 'application/octet-stream',
    upsert: true,
  })
  if (uploadError) throw new Error(`Could not encrypt an attachment: ${uploadError.message}`)
  return nextPath
}

async function removeFileIfPresent(bucket: string, path: string) {
  const slash = path.lastIndexOf('/')
  const folder = path.slice(0, slash)
  const name = path.slice(slash + 1)
  const storage = createClient().storage.from(bucket)
  const { data, error: listError } = await storage.list(folder, { search: name, limit: 100 })
  if (listError) throw new Error(`Could not check for a plaintext attachment: ${listError.message}`)
  if (!(data ?? []).some((file) => file.name === name)) return
  const { error } = await storage.remove([path])
  if (error) throw new Error(`Could not remove a plaintext attachment: ${error.message}`)
}

export async function uploadEncryptedFile(bucket: string, path: string, file: Blob, key: CryptoKey) {
  const encryptedPath = `${path}.enc`
  const encryptedBlob = await sealFileBlob(key, file, `attachment:${bucket}:${path}`)
  const { error } = await createClient().storage.from(bucket).upload(encryptedPath, encryptedBlob, {
    contentType: 'application/octet-stream',
  })
  if (error) throw new Error(error.message)
  return encryptedPath
}

export async function encryptedFileUrl(bucket: string, path: string | null | undefined, key: CryptoKey) {
  if (!path) return null
  const { data, error } = await createClient().storage.from(bucket).download(path)
  if (error || !data) throw new Error(`Could not load an attachment: ${error?.message ?? path}`)
  if (!path.endsWith('.enc')) throw new Error('An unencrypted attachment remains; encryption migration is required.')
  const decrypted = await openFileBlob(key, data, `attachment:${bucket}:${encryptedFileSourcePath(path)}`)
  return URL.createObjectURL(decrypted)
}

export async function migrateExistingData(userId: string, key: CryptoKey, onProgress?: MigrationProgress) {
  const sb = createClient()
  const wallpaperPaths = await listUserWallpaperPaths(userId)
  const [
    { data: entryRows, error: entriesError },
    { data: moodRows, error: moodsError },
    { data: momentRows, error: momentsError },
  ] = await Promise.all([
    sb.from('diary_entries').select('*,entry_tags(tags(name)),entry_images(id,image_path)').eq('user_id', userId),
    sb.from('daily_moods').select('*').eq('user_id', userId),
    sb.from('special_moments').select('*').eq('user_id', userId),
  ])
  if (entriesError) throw new Error(`Could not read diary entries for encryption: ${entriesError.message}`)
  if (moodsError) throw new Error(`Could not read moods for encryption: ${moodsError.message}`)
  if (momentsError) throw new Error(`Could not read special moments for encryption: ${momentsError.message}`)

  const entries = entryRows ?? []
  const moods = moodRows ?? []
  const moments = momentRows ?? []
  const imagesCount = entries.reduce((total, entry) => total + ((entry.entry_images ?? []) as Array<{ image_path: string }>).length, 0)
  const audioCount = entries.filter((entry) => entry.audio_path).length
  const total = entries.length + moods.length + moments.length + imagesCount + audioCount + wallpaperPaths.length
  let done = 0
  const tick = () => onProgress?.(++done, total)

  for (const wallpaperPath of wallpaperPaths) {
    const encryptedPath = await encryptFileIfNeeded('entry-images', wallpaperPath, key)
    const originalPath = encryptedFileSourcePath(encryptedPath)
    if (originalPath !== encryptedPath) await removeFileIfPresent('entry-images', originalPath)
    tick()
  }

  for (const entry of entries) {
    const images = (entry.entry_images ?? []) as Array<{ id: string; image_path: string }>
    for (const image of images) {
      const nextPath = await encryptFileIfNeeded('entry-images', image.image_path, key)
      if (nextPath !== image.image_path) {
        const { error } = await sb.from('entry_images').update({ image_path: nextPath }).eq('id', image.id).eq('user_id', userId)
        if (error) throw new Error(`Could not save an encrypted photo reference: ${error.message}`)
      }
      const originalPath = encryptedFileSourcePath(nextPath)
      if (originalPath !== nextPath) await removeFileIfPresent('entry-images', originalPath)
      tick()
    }

    let privateEntry: DiaryEntryPrivate
    if (entry.encrypted_payload) {
      privateEntry = await decryptStoredValue<DiaryEntryPrivate>(key, entry.encrypted_payload, `diary-entry:${userId}:${entry.id}`)
    } else {
      const tags = ((entry.entry_tags ?? []) as Array<{ tags: { name: string } | null }>)
        .map((item) => item.tags?.name).filter((name): name is string => !!name)
      privateEntry = {
        title: String(entry.title ?? ''),
        content: String(entry.content ?? ''),
        mood: entry.mood ?? null,
        entry_date: String(entry.entry_date),
        is_favourite: !!entry.is_favourite,
        is_draft: !!entry.is_draft,
        stickers: entry.stickers ?? [],
        audio_path: entry.audio_path ?? null,
        background: entry.background ?? 'night',
        font: entry.font ?? 'lora',
        tags,
      }
    }

    let originalAudioPath: string | null = null
    if (privateEntry.audio_path) {
      originalAudioPath = encryptedFileSourcePath(privateEntry.audio_path)
      privateEntry.audio_path = await encryptFileIfNeeded('entry-audio', privateEntry.audio_path, key)
      tick()
    }

    let originalWallpaperPath: string | null = null
    if (privateEntry.background?.startsWith('custom:')) {
      const wallpaperPath = privateEntry.background.slice('custom:'.length)
      originalWallpaperPath = encryptedFileSourcePath(wallpaperPath)
      const encryptedPath = await encryptFileIfNeeded('entry-images', wallpaperPath, key)
      privateEntry.background = `custom:${encryptedPath}`
      tick()
    }

    const sealed = await sealDiaryEntry(key, { ...privateEntry, id: entry.id, user_id: userId })
    const { error: saveError } = await sb.from('diary_entries').update(sealed).eq('id', entry.id).eq('user_id', userId)
    if (saveError) throw new Error(`Could not save an encrypted diary entry: ${saveError.message}`)
    if (originalAudioPath) await removeFileIfPresent('entry-audio', originalAudioPath)
    if (originalWallpaperPath) await removeFileIfPresent('entry-images', originalWallpaperPath)
    const { error: tagsError } = await sb.from('entry_tags').delete().eq('entry_id', entry.id)
    if (tagsError) throw new Error(`Entry encrypted, but plaintext tag links could not be removed: ${tagsError.message}`)
    tick()
  }

  for (const mood of moods) {
    if (!mood.encrypted_payload) {
      const encryptedPayload = JSON.stringify(await encryptJson(
        key,
        { mood: mood.mood, mood_date: mood.mood_date, note: mood.note ?? null },
        `daily-mood:${userId}:${mood.id}`,
      ))
      const { error } = await sb.from('daily_moods').update({
        mood: 'neutral',
        mood_date: HIDDEN_DATE,
        note: null,
        encrypted_payload: encryptedPayload,
        e2ee_version: 1,
      }).eq('id', mood.id).eq('user_id', userId)
      if (error) throw new Error(`Could not encrypt a mood record: ${error.message}`)
    }
    tick()
  }

  for (const moment of moments) {
    if (!moment.encrypted_payload) {
      const encryptedPayload = JSON.stringify(await encryptJson(key, {
        title: moment.title,
        moment_date: moment.moment_date,
        repeats_yearly: moment.repeats_yearly,
        reminder_days_before: moment.reminder_days_before,
      }, `special-moment:${userId}:${moment.id}`))
      const { error } = await sb.from('special_moments').update({
        title: 'Encrypted special moment',
        moment_date: HIDDEN_DATE,
        repeats_yearly: false,
        reminder_days_before: null,
        encrypted_payload: encryptedPayload,
        e2ee_version: 1,
      }).eq('id', moment.id).eq('user_id', userId)
      if (error) throw new Error(`Could not encrypt a special moment: ${error.message}`)
    }
    tick()
  }

  const { error: deleteTagsError } = await sb.from('tags').delete().eq('user_id', userId)
  if (deleteTagsError) throw new Error(`Private entry data is encrypted, but old plaintext tags could not be removed: ${deleteTagsError.message}`)
  onProgress?.(total, total)
}

export async function getDecryptedMoods(userId: string, key: CryptoKey) {
  const { data, error } = await createClient().from('daily_moods').select('*').eq('user_id', userId)
  if (error) throw new Error(`Could not load mood history: ${error.message}`)
  return Promise.all((data ?? []).map(async (row) => {
    if (!row.encrypted_payload) throw new Error('An unencrypted mood remains; encryption migration is required.')
    return {
      id: row.id as string,
      ...await decryptStoredValue<{ mood: string; mood_date: string; note: string | null }>(
        key,
        row.encrypted_payload,
        `daily-mood:${userId}:${row.id}`,
      ),
    }
  }))
}

export async function setEncryptedMood(userId: string, key: CryptoKey, date: string, mood: string | null) {
  const sb = createClient()
  const history = await getDecryptedMoods(userId, key)
  const existing = history.find((item) => item.mood_date === date)
  if (!mood) {
    if (!existing) return
    const { error } = await sb.from('daily_moods').delete().eq('id', existing.id).eq('user_id', userId)
    if (error) throw new Error(`Could not remove mood: ${error.message}`)
    return
  }
  const id = existing?.id ?? crypto.randomUUID()
  const encryptedPayload = JSON.stringify(await encryptJson(
    key,
    { mood, mood_date: date, note: existing?.note ?? null },
    `daily-mood:${userId}:${id}`,
  ))
  const { error } = await sb.from('daily_moods').upsert({
    id,
    user_id: userId,
    mood: 'neutral',
    mood_date: HIDDEN_DATE,
    note: null,
    encrypted_payload: encryptedPayload,
    e2ee_version: 1,
  }, { onConflict: 'id' })
  if (error) throw new Error(`Could not save mood: ${error.message}`)
}

export async function getDecryptedMoments(userId: string, key: CryptoKey) {
  const { data, error } = await createClient().from('special_moments').select('*').eq('user_id', userId)
  if (error) throw new Error(`Could not load special moments: ${error.message}`)
  return Promise.all((data ?? []).map(async (row) => {
    if (!row.encrypted_payload) throw new Error('An unencrypted special moment remains; encryption migration is required.')
    return {
      id: row.id as string,
      ...await decryptStoredValue<{
        title: string
        moment_date: string
        repeats_yearly: boolean
        reminder_days_before: number | null
      }>(key, row.encrypted_payload, `special-moment:${userId}:${row.id}`),
    }
  }))
}

export async function saveEncryptedMoment(
  userId: string,
  key: CryptoKey,
  value: { id?: string; title: string; moment_date: string; repeats_yearly: boolean; reminder_days_before: number | null },
) {
  const sb = createClient()
  const id = value.id ?? crypto.randomUUID()
  const encryptedPayload = JSON.stringify(await encryptJson(key, {
    title: value.title,
    moment_date: value.moment_date,
    repeats_yearly: value.repeats_yearly,
    reminder_days_before: value.reminder_days_before,
  }, `special-moment:${userId}:${id}`))
  const { error } = await sb.from('special_moments').upsert({
    id,
    user_id: userId,
    title: 'Encrypted special moment',
    moment_date: HIDDEN_DATE,
    repeats_yearly: false,
    reminder_days_before: null,
    encrypted_payload: encryptedPayload,
    e2ee_version: 1,
  }, { onConflict: 'id' })
  if (error) throw new Error(`Could not save special moment: ${error.message}`)
  return { ...value, id }
}
