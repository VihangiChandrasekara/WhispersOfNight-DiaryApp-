'use client'
import { useEffect } from 'react'
import { useApp } from '@/components/AppContext'

export default function Reminder() {
  const { settings } = useApp()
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
  return null
}
