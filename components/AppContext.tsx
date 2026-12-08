'use client'
import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/client'
import type { Profile, Settings } from '@/lib/types'
import { appFontKey } from '@/lib/moods'
import { clearActiveVault } from '@/lib/e2ee'

type Ctx = {
  user: User
  profile: Profile | null
  settings: Settings | null
  reload: () => Promise<void>
}
const C = createContext<Ctx | null>(null)
export const useApp = () => {
  const v = useContext(C)
  if (!v) throw new Error('useApp outside provider')
  return v
}

export function AppProvider({ children, onReady }: { children: React.ReactNode; onReady?: (s: Settings | null) => void }) {
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [settings, setSettings] = useState<Settings | null>(null)
  const [ready, setReady] = useState(false)

  const reload = useCallback(async () => {
    const sb = createClient()
    const { data } = await sb.auth.getUser()
    if (!data.user) { location.href = '/login'; return }
    setUser(data.user)
    const [{ data: p }, { data: s }] = await Promise.all([
      sb.from('profiles').select('*').eq('id', data.user.id).maybeSingle(),
      sb.from('user_settings').select('*').eq('user_id', data.user.id).maybeSingle(),
    ])
    let st = s as Settings | null
    if (!st) {
      const { data: ins } = await sb.from('user_settings').insert({ user_id: data.user.id }).select().maybeSingle()
      st = ins as Settings | null
    }
    setProfile(p as Profile | null)
    setSettings(st)
    document.documentElement.dataset.theme = st?.theme === 'light' ? 'light' : 'dark'
    document.documentElement.dataset.fontFamily = appFontKey(st?.font_family)
    document.documentElement.dataset.moodPack = st?.mood_sticker_pack ?? 'emoji'
    window.dispatchEvent(new Event('mood-pack-change'))
    document.documentElement.dataset.stickerSize = st?.sticker_size ?? 'medium'
    setReady(true)
    onReady?.(st)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const sb = createClient()
    const { data: { subscription } } = sb.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') clearActiveVault()
    })
    void reload()
    return () => subscription.unsubscribe()
  }, [reload])

  if (!ready || !user) return <div className="flex min-h-screen items-center justify-center text-slate-400">Opening your diary…</div>
  return <C.Provider value={{ user, profile, settings, reload }}>{children}</C.Provider>
}
