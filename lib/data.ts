import { createClient } from '@/lib/supabase/client'
import type { EntryRow } from '@/components/EntryCard'

export const ENTRY_SELECT = 'id,title,content,mood,entry_date,is_favourite,is_draft,stickers,entry_tags(tags(id,name))'

export async function fetchEntries(opts: { favourite?: boolean; limit?: number; from?: string; to?: string; search?: string; tag?: string; mood?: string } = {}) {
  const sb = createClient()
  let q = sb.from('diary_entries').select(ENTRY_SELECT).order('entry_date', { ascending: false }).order('created_at', { ascending: false })
  if (opts.favourite) q = q.eq('is_favourite', true)
  if (opts.from) q = q.gte('entry_date', opts.from)
  if (opts.to) q = q.lte('entry_date', opts.to)
  if (opts.mood) q = q.eq('mood', opts.mood)
  if (opts.search) {
    const s = opts.search.replace(/[%,()]/g, ' ')
    q = q.or(`title.ilike.%${s}%,content.ilike.%${s}%`)
  }
  if (opts.limit) q = q.limit(opts.limit)
  const { data } = await q
  let rows = (data ?? []) as unknown as EntryRow[]
  if (opts.tag) rows = rows.filter((r) => r.entry_tags?.some((t) => t.tags?.name === opts.tag))
  return rows
}

export async function toggleFavourite(userId: string, e: { id: string; is_favourite: boolean }) {
  const sb = createClient()
  const next = !e.is_favourite
  await sb.from('diary_entries').update({ is_favourite: next }).eq('id', e.id)
  if (next) await sb.from('favourites').upsert({ user_id: userId, entry_id: e.id }, { onConflict: 'user_id,entry_id' })
  else await sb.from('favourites').delete().eq('entry_id', e.id).eq('user_id', userId)
  return next
}

export async function fetchTags() {
  const { data } = await createClient().from('tags').select('id,name').order('name')
  return (data ?? []) as { id: string; name: string }[]
}
