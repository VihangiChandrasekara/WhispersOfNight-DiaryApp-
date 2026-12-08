import { createClient } from '@/lib/supabase/client'
import type { EntryRow } from '@/components/EntryCard'
import { decryptStoredValue, getActiveVault, openDiaryEntry, sealDiaryEntry, type DiaryEntryPrivate, type StoredEntry } from '@/lib/e2ee'
import { stripHtml } from '@/lib/utils'

export const ENTRY_SELECT = '*,entry_images(id,image_path)'

export async function fetchEntries(opts: { favourite?: boolean; limit?: number; from?: string; to?: string; search?: string; tag?: string; mood?: string } = {}) {
  const sb = createClient()
  const { data, error } = await sb.from('diary_entries').select(ENTRY_SELECT).order('created_at', { ascending: false })
  if (error) throw new Error(`Could not load diary entries: ${error.message}`)
  const { data: authData, error: authError } = await sb.auth.getUser()
  if (authError || !authData.user) throw new Error(`Could not identify the signed-in user: ${authError?.message ?? 'No user found.'}`)
  const key = getActiveVault(authData.user.id)
  let rows = await Promise.all((data ?? []).map((row) => openDiaryEntry(key, row as unknown as StoredEntry))) as EntryRow[]
  if (opts.favourite) rows = rows.filter((row) => row.is_favourite)
  if (opts.from) rows = rows.filter((row) => row.entry_date >= opts.from!)
  if (opts.to) rows = rows.filter((row) => row.entry_date <= opts.to!)
  if (opts.mood) rows = rows.filter((row) => row.mood === opts.mood)
  if (opts.search) {
    const needle = opts.search.toLocaleLowerCase()
    rows = rows.filter((row) => `${row.title}\n${stripHtml(row.content)}`.toLocaleLowerCase().includes(needle))
  }
  if (opts.tag) rows = rows.filter((row) => row.entry_tags?.some((entryTag) => entryTag.tags?.name === opts.tag))
  rows.sort((a, b) => b.entry_date.localeCompare(a.entry_date))
  if (opts.limit) rows = rows.slice(0, opts.limit)
  return rows
}

export async function toggleFavourite(userId: string, entry: { id: string; is_favourite: boolean }) {
  const sb = createClient()
  const next = !entry.is_favourite
  const { data, error: loadError } = await sb.from('diary_entries').select('*').eq('id', entry.id).eq('user_id', userId).single()
  if (loadError) throw new Error(`Could not load diary entry: ${loadError.message}`)
  const key = getActiveVault(userId)
  const privateEntry = await decryptStoredValue<DiaryEntryPrivate>(key, data.encrypted_payload, `diary-entry:${userId}:${entry.id}`)
  const sealed = await sealDiaryEntry(key, { ...privateEntry, is_favourite: next, id: entry.id, user_id: userId })
  const { error } = await sb.from('diary_entries').update(sealed).eq('id', entry.id).eq('user_id', userId)
  if (error) throw new Error(`Could not update favourite: ${error.message}`)
  return next
}

export async function fetchTags() {
  const entries = await fetchEntries()
  const names = new Set(entries.flatMap((entry) => entry.entry_tags?.map((item) => item.tags?.name).filter((name): name is string => !!name) ?? []))
  return Array.from(names).sort().map((name) => ({ id: name, name }))
}
