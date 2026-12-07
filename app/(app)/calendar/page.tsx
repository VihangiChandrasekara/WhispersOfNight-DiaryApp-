'use client'
import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { addMonths, eachDayOfInterval, endOfMonth, format, getDay, parseISO, startOfMonth } from 'date-fns'
import { Bell, CalendarPlus, ChevronLeft, ChevronRight, Gift, PenLine, Trash2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { MOODS } from '@/lib/moods'
import { cx, stripHtml, todayStr } from '@/lib/utils'
import MoodSticker from '@/components/MoodSticker'
import { useApp } from '@/components/AppContext'

type Row = { id: string; title: string; content: string; mood: string | null; entry_date: string }
type SpecialMoment = {
  id: string
  title: string
  moment_date: string
  repeats_yearly: boolean
  reminder_days_before: number | null
}

const occursOn = (moment: SpecialMoment, date: string) =>
  moment.moment_date === date ||
  (moment.repeats_yearly && moment.moment_date.slice(5) === date.slice(5))

export default function Calendar() {
  const { user } = useApp()
  const [cursor, setCursor] = useState(() => startOfMonth(new Date()))
  const [rows, setRows] = useState<Row[]>([])
  const [moods, setMoods] = useState<Record<string, string>>({})
  const [moments, setMoments] = useState<SpecialMoment[]>([])
  const [sel, setSel] = useState(format(new Date(), 'yyyy-MM-dd'))
  const [showMomentForm, setShowMomentForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [momentTitle, setMomentTitle] = useState('')
  const [momentDate, setMomentDate] = useState(format(new Date(), 'yyyy-MM-dd'))
  const [repeatsYearly, setRepeatsYearly] = useState(false)
  const [reminderDays, setReminderDays] = useState('')
  const [savingMoment, setSavingMoment] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const sb = createClient()
    const from = format(cursor, 'yyyy-MM-dd')
    const to = format(endOfMonth(cursor), 'yyyy-MM-dd')
    sb.from('diary_entries').select('id,title,content,mood,entry_date').gte('entry_date', from).lte('entry_date', to)
      .then(({ data, error: queryError }) => {
        if (queryError) { setError(queryError.message); return }
        setRows((data ?? []) as Row[])
      })
    sb.from('daily_moods').select('mood,mood_date').gte('mood_date', from).lte('mood_date', to)
      .then(({ data, error: queryError }) => {
        if (queryError) { setError(queryError.message); return }
        setMoods(Object.fromEntries((data ?? []).map((d) => [d.mood_date, d.mood])))
      })
    sb.from('special_moments').select('id,title,moment_date,repeats_yearly,reminder_days_before').eq('user_id', user.id)
      .then(({ data, error: queryError }) => {
        if (queryError) { setError(queryError.message); return }
        setMoments((data ?? []) as SpecialMoment[])
      })
  }, [cursor, user.id])

  const days = useMemo(() => eachDayOfInterval({ start: cursor, end: endOfMonth(cursor) }), [cursor])
  const byDate = useMemo(() => { const m: Record<string, Row[]> = {}; rows.forEach((r) => (m[r.entry_date] ??= []).push(r)); return m }, [rows])
  const dayEntries = byDate[sel] ?? []
  const dayMoments = moments.filter((moment) => occursOn(moment, sel))

  function startAddMoment() {
    setEditingId(null)
    setMomentTitle('')
    setMomentDate(sel)
    setRepeatsYearly(sel < todayStr())
    setReminderDays('')
    setError('')
    setShowMomentForm(true)
  }

  function startEditMoment(moment: SpecialMoment) {
    setEditingId(moment.id)
    setMomentTitle(moment.title)
    setMomentDate(moment.moment_date)
    setRepeatsYearly(moment.repeats_yearly)
    setReminderDays(moment.reminder_days_before === null ? '' : String(moment.reminder_days_before))
    setError('')
    setShowMomentForm(true)
  }

  async function saveMoment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const title = momentTitle.trim()
    if (!title || title.length > 120 || (momentDate < todayStr() && !(editingId && repeatsYearly))) {
      setError('Enter a title (up to 120 characters). Past dates must repeat yearly.')
      return
    }
    setSavingMoment(true)
    setError('')
    let notificationWarning = ''
    if (reminderDays !== '') {
      if (!('Notification' in window)) {
        notificationWarning = 'Moment saved, but browser notifications are not supported here.'
      } else if (Notification.permission === 'default') {
        const permission = await Notification.requestPermission()
        if (permission !== 'granted') notificationWarning = 'Moment saved, but browser notifications are not enabled. Allow notifications for this site to receive reminders.'
      } else if (Notification.permission !== 'granted') {
        notificationWarning = 'Moment saved, but browser notifications are blocked. Check this site’s notification permissions.'
      }
    }
    const sb = createClient()
    const payload = {
      title,
      moment_date: momentDate,
      repeats_yearly: repeatsYearly,
      reminder_days_before: reminderDays === '' ? null : Number(reminderDays),
    }
    const query = editingId
      ? sb.from('special_moments').update(payload).eq('id', editingId).eq('user_id', user.id)
      : sb.from('special_moments').insert({ ...payload, user_id: user.id })
    const { data, error: saveError } = await query.select('id,title,moment_date,repeats_yearly,reminder_days_before').single()
    if (saveError) {
      setError(saveError.message)
      setSavingMoment(false)
      return
    }
    setMoments((current) => editingId
      ? current.map((moment) => moment.id === editingId ? data as SpecialMoment : moment)
      : [...current, data as SpecialMoment])
    setShowMomentForm(false)
    setError(notificationWarning)
    setSavingMoment(false)
    window.dispatchEvent(new Event('special-moment-change'))
  }

  async function deleteMoment(moment: SpecialMoment) {
    const { error: deleteError } = await createClient().from('special_moments').delete().eq('id', moment.id).eq('user_id', user.id)
    if (deleteError) { setError(deleteError.message); return }
    setMoments((current) => current.filter((item) => item.id !== moment.id))
    window.dispatchEvent(new Event('special-moment-change'))
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-semibold text-white">Calendar</h1>
      <div className="grid gap-5 lg:grid-cols-[1fr_20rem]">
        <div className="card">
          <div className="mb-4 flex items-center justify-between">
            <button className="btn-ghost" aria-label="Previous month" onClick={() => setCursor(addMonths(cursor, -1))}><ChevronLeft size={16} /></button>
            <span className="font-semibold text-white">{format(cursor, 'MMMM yyyy')}</span>
            <button className="btn-ghost" aria-label="Next month" onClick={() => setCursor(addMonths(cursor, 1))}><ChevronRight size={16} /></button>
          </div>
          <div className="muted mb-1 grid grid-cols-7 text-center text-xs">{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => <div key={d}>{d}</div>)}</div>
          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: getDay(cursor) }).map((_, i) => <div key={`b${i}`} />)}
            {days.map((d) => {
              const k = format(d, 'yyyy-MM-dd')
              const has = !!byDate[k]
              const hasMoment = moments.some((moment) => occursOn(moment, k))
              const mk = moods[k] ?? byDate[k]?.find((e) => e.mood)?.mood
              return (
                <button key={k} onClick={() => setSel(k)} aria-label={`${format(d, 'd MMMM')}${hasMoment ? ', special moment' : ''}`} className={cx('flex aspect-square flex-col items-center justify-center rounded-xl border text-sm transition', sel === k ? 'border-lav-400 bg-lav-500/20' : 'border-transparent hover:bg-ink-700', has && 'font-semibold text-white')}>
                  <span>{format(d, 'd')}</span>
                  <span className="flex h-4 items-center justify-center gap-0.5">
                    {mk ? <MoodSticker mood={mk} size={16} /> : has ? <span className="inline-block h-1.5 w-1.5 rounded-full bg-lav-400" /> : null}
                    {hasMoment && <Gift aria-label="Special moment" size={11} className="text-amber-300" />}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
        <div className="card space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-semibold text-white">{format(parseISO(sel), 'EEEE, d MMM')}</h2>
            <button type="button" className="btn-ghost !px-2.5 !py-1.5" onClick={startAddMoment}><CalendarPlus size={16} /><span className="text-xs">Add moment</span></button>
          </div>
          {error && <p role="alert" className="rounded-lg bg-red-500/10 p-2 text-xs text-red-200">{error}</p>}
          {dayMoments.map((moment) => (
            <div key={moment.id} className="rounded-xl border border-amber-300/20 bg-amber-300/5 p-3">
              <div className="flex items-start gap-2">
                <Gift size={18} className="mt-0.5 shrink-0 text-amber-300" />
                <div className="min-w-0 flex-1">
                  <p className="break-words font-medium text-white">{moment.title}</p>
                  <p className="muted text-xs">
                    {moment.repeats_yearly ? 'Repeats yearly' : 'Special moment'}
                    {moment.reminder_days_before !== null && ` · Reminder ${moment.reminder_days_before === 0 ? 'on the day' : `${moment.reminder_days_before} day${moment.reminder_days_before === 1 ? '' : 's'} before`}`}
                  </p>
                  <div className="mt-2 flex gap-3 text-xs">
                    <button type="button" className="text-lav-200 hover:underline" onClick={() => startEditMoment(moment)}>Edit</button>
                    <button type="button" className="text-red-300 hover:underline" onClick={() => void deleteMoment(moment)}>Delete</button>
                  </div>
                </div>
                {moment.reminder_days_before !== null && <Bell size={14} className="shrink-0 text-lav-200" aria-label="Reminder enabled" />}
              </div>
            </div>
          ))}
          {dayMoments.length === 0 && <p className="muted text-sm">No special moments on this day.</p>}
          {showMomentForm && (
            <form onSubmit={(event) => void saveMoment(event)} className="space-y-3 rounded-xl border border-white/10 bg-ink-800/60 p-3">
              <h3 className="font-medium text-white">{editingId ? 'Edit special moment' : 'Add a special moment'}</h3>
              <label className="block space-y-1 text-xs muted">
                <span>Title</span>
                <input required maxLength={120} className="input" placeholder="Birthday, anniversary…" value={momentTitle} onChange={(event) => setMomentTitle(event.target.value)} />
              </label>
              <label className="block space-y-1 text-xs muted">
                <span>Date</span>
                <input required type="date" className="input" value={momentDate} onChange={(event) => {
                  const date = event.target.value
                  setMomentDate(date)
                  if (date < todayStr()) setRepeatsYearly(true)
                }} />
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-200">
                <input type="checkbox" checked={repeatsYearly} onChange={(event) => setRepeatsYearly(event.target.checked)} />
                Repeat every year
              </label>
              <p className="muted text-xs">Use a past date for a birthday or anniversary; past dates repeat yearly.</p>
              <label className="block space-y-1 text-xs muted">
                <span>Notification reminder</span>
                <select className="input" value={reminderDays} onChange={(event) => setReminderDays(event.target.value)}>
                  <option value="">No reminder</option>
                  <option value="0">On the day</option>
                  <option value="1">1 day before</option>
                  <option value="7">1 week before</option>
                </select>
              </label>
              <p className="muted text-xs">Browser reminders are delivered while Whispers of Night is open and notifications are allowed.</p>
              <div className="flex gap-2">
                <button type="submit" className="btn-primary flex-1" disabled={savingMoment}>{savingMoment ? 'Saving…' : 'Save moment'}</button>
                <button type="button" className="btn-ghost" onClick={() => setShowMomentForm(false)} disabled={savingMoment}>Cancel</button>
              </div>
            </form>
          )}
          {dayEntries.length === 0 && <p className="muted text-sm">No entries on this day.</p>}
          {dayEntries.map((e) => <Link key={e.id} href={`/diary/${e.id}`} className="block rounded-xl bg-ink-700/60 p-3 hover:bg-ink-700"><div className="flex items-center gap-1 font-medium text-white"><MoodSticker mood={e.mood} size={24} />{e.title || 'Untitled memory'}</div><p className="muted line-clamp-2 text-sm">{stripHtml(e.content)}</p></Link>)}
          <Link href={`/diary/new?date=${sel}`} className="btn-primary w-full"><PenLine size={16} /> Write for this day</Link>
        </div>
      </div>
    </div>
  )
}
