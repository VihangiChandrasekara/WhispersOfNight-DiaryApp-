'use client'
import { useCallback, useEffect, useRef } from 'react'
import { useApp } from '@/components/AppContext'
import { addDays, format, parseISO } from 'date-fns'
import { createClient } from '@/lib/supabase/client'

export default function Reminder() {
  const { settings, user } = useApp()
  const moments = useRef<Array<{ id: string; title: string; moment_date: string; repeats_yearly: boolean; reminder_days_before: number | null }>>([])

  useEffect(() => {
    if (!settings?.reminder_enabled || !('Notification' in window)) return
    const t = setInterval(() => {
      const now = new Date()
      const hm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
      const key = `dd_reminded_${now.toDateString()}`
      if (hm === settings.reminder_time && Notification.permission === 'granted' && !localStorage.getItem(key)) {
        localStorage.setItem(key, '1')
        new Notification('Whispers of Night', { body: 'Take a moment to write about your day.', icon: '/icons/whispers-book-logo-192.png' })
      }
    }, 20000)
    return () => clearInterval(t)
  }, [settings?.reminder_enabled, settings?.reminder_time])

  const loadMoments = useCallback(async () => {
    const { data, error } = await createClient()
      .from('special_moments')
      .select('id,title,moment_date,repeats_yearly,reminder_days_before')
      .eq('user_id', user.id)
      .not('reminder_days_before', 'is', null)
    if (error) {
      console.error('Unable to load special moment reminders:', error.message)
      return
    }
    moments.current = data ?? []
  }, [user.id])

  useEffect(() => {
    if (!('Notification' in window)) return
    const checkMoments = () => {
      if (Notification.permission !== 'granted') return
      const today = format(new Date(), 'yyyy-MM-dd')
      for (const moment of moments.current) {
        const [year, month, day] = moment.moment_date.split('-').map(Number)
        let occurrence = moment.repeats_yearly
          ? new Date(new Date().getFullYear(), month - 1, day)
          : parseISO(moment.moment_date)
        if (moment.repeats_yearly && format(occurrence, 'yyyy-MM-dd') < today) {
          occurrence = new Date(new Date().getFullYear() + 1, month - 1, day)
        }
        const notifyDate = format(addDays(occurrence, -(moment.reminder_days_before ?? 0)), 'yyyy-MM-dd')
        const key = `dd_special_moment_${moment.id}_${format(occurrence, 'yyyy-MM-dd')}`
        if (notifyDate <= today && format(occurrence, 'yyyy-MM-dd') >= today && !localStorage.getItem(key)) {
          localStorage.setItem(key, '1')
          new Notification(`Upcoming: ${moment.title}`, {
            body: moment.reminder_days_before === 0
              ? 'Your special moment is today.'
              : `Your special moment is in ${moment.reminder_days_before} day${moment.reminder_days_before === 1 ? '' : 's'}.`,
            icon: '/icons/whispers-book-logo-192.png',
          })
        }
      }
    }
    void loadMoments().then(checkMoments)
    const interval = window.setInterval(checkMoments, 20000)
    window.addEventListener('special-moment-change', loadMoments)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener('special-moment-change', loadMoments)
    }
  }, [loadMoments])

  return null
}
