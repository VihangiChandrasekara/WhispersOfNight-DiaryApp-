import { createClient } from '@/lib/supabase/client'
import { sanitizeHtml, stripHtml } from '@/lib/utils'
import { moodOf } from '@/lib/moods'

export async function loadAll() {
  const sb = createClient()
  const { data } = await sb.from('diary_entries').select('*, entry_tags(tags(name))').order('entry_date', { ascending: true })
  return (data ?? []) as any[]
}

function download(name: string, blob: Blob) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob); a.download = name; a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
const stamp = () => new Date().toISOString().slice(0, 10)

export async function exportTxt() {
  const rows = await loadAll()
  const txt = rows.map((e) => `${e.entry_date}  ${moodOf(e.mood)?.label ?? ''}\n${e.title || 'Untitled'}\n\n${stripHtml(e.content)}\n\nTags: ${(e.entry_tags ?? []).map((t: any) => t.tags?.name).filter(Boolean).join(', ')}\n${'-'.repeat(48)}\n`).join('\n')
  download(`whispers-of-night-${stamp()}.txt`, new Blob([txt || 'No entries.'], { type: 'text/plain' }))
}

export async function exportPdf() {
  const { jsPDF } = await import('jspdf')
  const rows = await loadAll()
  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  const W = 595 - 80; let y = 60
  const need = (h: number) => { if (y + h > 780) { doc.addPage(); y = 60 } }
  doc.setFont('times', 'bold'); doc.setFontSize(22); doc.text('My Whispers of Night', 40, y); y += 36
  rows.forEach((e) => {
    need(60)
    doc.setFont('times', 'italic'); doc.setFontSize(10); doc.setTextColor(120); doc.text(`${e.entry_date}${e.mood ? '  ·  ' + moodOf(e.mood)?.label : ''}`, 40, y); y += 16
    doc.setFont('times', 'bold'); doc.setFontSize(14); doc.setTextColor(20); doc.text(doc.splitTextToSize(e.title || 'Untitled', W), 40, y); y += 20
    doc.setFont('times', 'normal'); doc.setFontSize(11)
    // jsPDF's built-in fonts only support Latin characters; others are replaced.
    const lines = doc.splitTextToSize(stripHtml(e.content).replace(/[^\x09\x0A\x20-\x7E -ÿ]/g, '?'), W)
    lines.forEach((l: string) => { need(16); doc.text(l, 40, y); y += 15 })
    y += 22
  })
  doc.save(`whispers-of-night-${stamp()}.pdf`)
}

export async function backupJson() {
  const sb = createClient()
  const [entries, moods, settings] = await Promise.all([loadAll(), sb.from('daily_moods').select('mood,mood_date,note'), sb.from('profiles').select('username').maybeSingle()])
  const payload = {
    app: 'WhispersOfNight', version: 1, exportedAt: new Date().toISOString(), username: settings.data?.username,
    entries: entries.map((e) => ({ id: e.id, title: e.title, content: e.content, mood: e.mood, entry_date: e.entry_date, is_draft: e.is_draft, is_favourite: e.is_favourite, font: e.font, background: e.background, stickers: e.stickers, tags: (e.entry_tags ?? []).map((t: any) => t.tags?.name).filter(Boolean) })),
    daily_moods: moods.data ?? [],
    note: 'Photos and voice notes are not included in this backup file.',
  }
  download(`whispers-of-night-backup-${stamp()}.json`, new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }))
}

export async function restoreJson(file: File, userId: string) {
  const sb = createClient()
  const data = JSON.parse(await file.text())
  if (data?.app !== 'WhispersOfNight' || !Array.isArray(data.entries)) throw new Error('This is not a Whispers of Night backup file.')
  let n = 0
  for (const e of data.entries) {
    const id = crypto.randomUUID()
    const { error } = await sb.from('diary_entries').insert({
      id, user_id: userId, title: String(e.title ?? '').slice(0, 300), content: sanitizeHtml(String(e.content ?? '')), mood: e.mood ?? null,
      entry_date: e.entry_date, is_draft: !!e.is_draft, is_favourite: !!e.is_favourite, font: e.font ?? 'lora', background: e.background ?? 'night', stickers: e.stickers ?? [],
    })
    if (error) continue
    n++
    const tags: string[] = (e.tags ?? []).map((t: any) => String(t).slice(0, 40))
    if (tags.length) {
      await sb.from('tags').upsert(tags.map((name) => ({ user_id: userId, name })), { onConflict: 'user_id,name' })
      const { data: rows } = await sb.from('tags').select('id').in('name', tags)
      if (rows?.length) await sb.from('entry_tags').insert(rows.map((t) => ({ entry_id: id, tag_id: t.id })))
    }
  }
  if (data.daily_moods?.length) await sb.from('daily_moods').upsert(data.daily_moods.map((d: any) => ({ user_id: userId, mood: d.mood, mood_date: d.mood_date, note: d.note ?? null })), { onConflict: 'user_id,mood_date' })
  return n
}
