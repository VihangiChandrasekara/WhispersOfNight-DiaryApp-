'use client'
import Link from 'next/link'
import Image from 'next/image'
import { useEffect, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { BarChart3, Bell, BookOpen, CalendarDays, Heart, Home, Lock, LogOut, PenLine, Search, Settings, Smile, User } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useApp } from '@/components/AppContext'
import { setUnlocked } from '@/lib/lock'
import { cx, signedUrl } from '@/lib/utils'
import { clearActiveVault } from '@/lib/e2ee'

const ITEMS = [
  { href: '/dashboard', label: 'Home', icon: Home },
  { href: '/diary', label: 'My Diary', icon: BookOpen },
  { href: '/calendar', label: 'Calendar', icon: CalendarDays },
  { href: '/mood', label: 'Moods', icon: Smile },
  { href: '/favourites', label: 'Favourites', icon: Heart },
  { href: '/search', label: 'Search', icon: Search },
  { href: '/stats', label: 'Statistics', icon: BarChart3 },
  { href: '/profile', label: 'Profile', icon: User },
  { href: '/settings', label: 'Settings', icon: Settings },
]
const MOBILE = ['/dashboard', '/diary', '/calendar', '/mood', '/settings']

export default function Nav() {
  const path = usePathname()
  const router = useRouter()
  const { settings, profile, user } = useApp()
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission | 'unsupported'>('default')
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null)
  const active = (h: string) => path === h || (h !== '/dashboard' && path.startsWith(h))
  const avatar = (profile?.username || user.email || 'U').trim().slice(0, 1).toUpperCase()

  useEffect(() => {
    let active = true
    setAvatarUrl(null)
    signedUrl('avatars', profile?.avatar_path).then((url) => {
      if (active) setAvatarUrl(url)
    })
    return () => { active = false }
  }, [profile?.avatar_path])

  function toggleNotifications() {
    if (!notificationsOpen) {
      setNotificationPermission('Notification' in window ? Notification.permission : 'unsupported')
    }
    setNotificationsOpen((open) => !open)
  }

  async function logout() {
    setUnlocked(false)
    await createClient().auth.signOut()
    router.replace('/login'); router.refresh()
  }
  return (
    <>
      <aside className="sidebar fixed inset-y-0 left-0 z-40 hidden w-52 flex-col border-r p-3 md:flex">
        <div className="mb-4 flex flex-col items-center gap-1">
          <Image src="/icons/whispers-book-logo.png" alt="" width={44} height={44} />
          <span className="font-display text-sm font-semibold text-white">Whispers of Night</span>
        </div>
        <Link href="/diary/new" className="btn-primary mb-3 w-full"><PenLine size={16} /> New entry</Link>
        <nav className="flex-1 space-y-0.5 overflow-y-auto">
          {ITEMS.map(({ href, label, icon: I }) => (
            <Link key={href} href={href} className={cx('flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition', active(href) ? 'bg-lav-500/20 text-lav-300' : 'muted hover:bg-ink-700')}>
              <I size={18} />{label}
            </Link>
          ))}
        </nav>
        <div className="sidebar-note my-3 rounded-xl border border-white/10 p-3 text-xs text-white">
          <div className="font-medium">Keep writing…</div>
          <div className="mt-1 text-white/70">You&apos;re doing great! 💜</div>
        </div>
        {settings?.lock_enabled && settings.pin_hash && (
          <button onClick={() => { setUnlocked(false); clearActiveVault(); location.reload() }} className="btn-ghost mb-2 w-full"><Lock size={16} /> Lock now</button>
        )}
        <button onClick={logout} className="btn-ghost w-full"><LogOut size={16} /> Log out</button>
      </aside>

      <header className="app-topbar fixed inset-x-0 top-0 z-30 flex h-16 items-center gap-3 px-4 md:left-52 md:px-6">
        {path !== '/dashboard' && (
          <Link href="/search" className="app-search flex h-9 min-w-0 flex-1 items-center gap-3 rounded-full px-4 text-sm">
            <Search size={16} />
            <span className="truncate">Search your diary...</span>
          </Link>
        )}
        <div className={cx('relative', path === '/dashboard' && 'ml-auto')}>
          <button type="button" aria-label="Notifications" aria-expanded={notificationsOpen} onClick={toggleNotifications} className="muted rounded-full p-2 transition hover:bg-white/10 hover:text-white">
            <Bell size={18} />
          </button>
          {notificationsOpen && (
            <section role="dialog" aria-label="Notifications" className="absolute right-0 top-full z-50 mt-2 w-72 rounded-2xl border border-lav-400/20 bg-ink-950/95 p-4 text-sm shadow-2xl shadow-black/40 backdrop-blur-xl">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-semibold text-white">Notifications</h2>
                <button type="button" aria-label="Close notifications" onClick={() => setNotificationsOpen(false)} className="muted rounded-md px-2 py-1 hover:bg-white/10 hover:text-white">×</button>
              </div>
              {notificationPermission === 'unsupported' ? (
                <p className="muted">Browser notifications aren&apos;t supported here.</p>
              ) : notificationPermission === 'denied' ? (
                <p className="muted">Notifications are blocked in your browser. Update this site&apos;s permissions to receive reminders.</p>
              ) : settings?.reminder_enabled ? (
                <div className="rounded-xl border border-lav-400/15 bg-white/5 p-3">
                  <p className="font-medium text-lav-200">Daily writing reminder</p>
                  <p className="muted mt-1">Scheduled for {settings.reminder_time}. It appears while the app is open.</p>
                </div>
              ) : (
                <p className="muted">No active reminders. Turn on a daily writing reminder to receive notifications.</p>
              )}
              <Link href="/settings" onClick={() => setNotificationsOpen(false)} className="btn-ghost mt-3 w-full">Manage reminders</Link>
            </section>
          )}
        </div>
        <Link href="/profile" aria-label="Open profile" title="Open profile" className="app-avatar relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full text-sm font-semibold text-white">
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatarUrl} alt="" className="absolute inset-0 h-full w-full object-cover" onError={() => setAvatarUrl(null)} />
          ) : avatar}
        </Link>
      </header>

      <nav className="sidebar fixed inset-x-0 bottom-0 z-30 flex justify-around border-t border-ink-600/60 bg-ink-800/95 px-1 py-1.5 backdrop-blur md:hidden">
        {ITEMS.filter((i) => MOBILE.includes(i.href)).map(({ href, label, icon: I }) => (
          <Link key={href} href={href} className={cx('flex flex-1 flex-col items-center gap-0.5 rounded-lg py-1.5 text-[10px]', active(href) ? 'text-lav-300' : 'muted')}>
            <I size={20} />{label.split(' ')[0]}
          </Link>
        ))}
      </nav>
      <Link href="/diary/new" aria-label="New entry" className="fixed bottom-20 right-4 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-lav-500 text-white shadow-xl md:hidden"><PenLine /></Link>
    </>
  )
}
