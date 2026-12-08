import { createClient } from '@/lib/supabase/client'
import { sanitizeHtml, stripHtml } from '@/lib/utils'
import { moodOf } from '@/lib/moods'
import { fetchEntries } from '@/lib/data'
import { getActiveVault, sealDiaryEntry, type DiaryEntryPrivate } from '@/lib/e2ee'
import { getDecryptedMoods, getDecryptedMoments, saveEncryptedMoment, setEncryptedMood } from '@/lib/e2ee-data'

export async function loadAll() {
  return (await fetchEntries()).sort((a, b) => a.entry_date.localeCompare(b.entry_date))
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
  const { data: userResult, error: userError } = await sb.auth.getUser()
  if (userError || !userResult.user) throw new Error(`Could not identify the signed-in user: ${userError?.message ?? 'No user found.'}`)
  const key = getActiveVault(userResult.user.id)
  const [entries, moods, moments, settings] = await Promise.all([
    loadAll(),
    getDecryptedMoods(userResult.user.id, key),
    getDecryptedMoments(userResult.user.id, key),
    sb.from('profiles').select('username').maybeSingle(),
  ])
  if (settings.error) throw new Error(`Could not load profile for backup: ${settings.error.message}`)
  const payload = {
    app: 'WhispersOfNight', version: 1, exportedAt: new Date().toISOString(), username: settings.data?.username,
    entries: entries.map((e) => ({ id: e.id, title: e.title, content: e.content, mood: e.mood, entry_date: e.entry_date, is_draft: e.is_draft, is_favourite: e.is_favourite, font: e.font, background: e.background, stickers: e.stickers, tags: (e.entry_tags ?? []).map((t) => t.tags?.name).filter(Boolean) })),
    daily_moods: moods,
    special_moments: moments,
    note: 'Photos and voice notes are not included in this backup file.',
  }
  download(`whispers-of-night-backup-${stamp()}.json`, new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }))
}

export async function restoreJson(file: File, userId: string) {
  const sb = createClient()
  const key = getActiveVault(userId)
  const data = JSON.parse(await file.text())
  if (data?.app !== 'WhispersOfNight' || !Array.isArray(data.entries)) throw new Error('This is not a Whispers of Night backup file.')
  let n = 0
  for (const e of data.entries) {
    const id = crypto.randomUUID()
    const privateEntry: DiaryEntryPrivate = {
      title: String(e.title ?? '').slice(0, 300),
      content: sanitizeHtml(String(e.content ?? '')),
      mood: e.mood ?? null,
      entry_date: String(e.entry_date),
      is_draft: !!e.is_draft,
      is_favourite: !!e.is_favourite,
      font: e.font ?? 'lora',
      background: e.background ?? 'night',
      stickers: e.stickers ?? [],
      audio_path: null,
      tags: (e.tags ?? []).map((tag: unknown) => String(tag).slice(0, 40)),
    }
    const sealed = await sealDiaryEntry(key, { ...privateEntry, id, user_id: userId })
    const { error } = await sb.from('diary_entries').insert({ id, user_id: userId, ...sealed })
    if (error) throw new Error(`Could not restore an encrypted diary entry: ${error.message}`)
    n++
  }
  for (const mood of data.daily_moods ?? []) {
    await setEncryptedMood(userId, key, String(mood.mood_date), String(mood.mood))
  }
  for (const moment of data.special_moments ?? []) {
    await saveEncryptedMoment(userId, key, {
      title: String(moment.title),
      moment_date: String(moment.moment_date),
      repeats_yearly: !!moment.repeats_yearly,
      reminder_days_before: moment.reminder_days_before === null ? null : Number(moment.reminder_days_before),
    })
  }
  return n
}
