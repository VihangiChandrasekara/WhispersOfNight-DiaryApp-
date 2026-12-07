'use client'
import { useState } from 'react'
import Image from 'next/image'
import { createClient } from '@/lib/supabase/client'
import { useApp } from '@/components/AppContext'
import { MOODS } from '@/lib/moods'
import { isImageSticker, STICKER_PACKS } from '@/lib/stickers'
import MoodSticker from '@/components/MoodSticker'
import { cx } from '@/lib/utils'

export default function MoodPicker({ value, onChange }: { value: string | null; onChange: (k: string | null) => void }) {
  const { user, settings, reload } = useApp()
  const [showMoreStyles, setShowMoreStyles] = useState(false)
  const [savingPack, setSavingPack] = useState(false)
  const [error, setError] = useState('')
  const activePack = settings?.mood_sticker_pack ?? 'emoji'

  async function choosePack(packId: string) {
    if (packId === activePack || savingPack) return
    setSavingPack(true)
    setError('')
    const { error: updateError } = await createClient()
      .from('user_settings')
      .update({ mood_sticker_pack: packId })
      .eq('user_id', user.id)
    if (updateError) {
      setError(updateError.message)
      setSavingPack(false)
      return
    }
    await reload()
    setSavingPack(false)
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-4 gap-2">
        {MOODS.map((m) => (
          <button key={m.key} type="button" onClick={() => onChange(value === m.key ? null : m.key)} title={m.label}
            className={cx('flex min-h-[5.5rem] flex-col items-center justify-center rounded-xl border px-2 py-2 text-xs transition', value === m.key ? 'border-lav-400 bg-lav-500/20 text-lav-200' : 'border-ink-600 muted hover:bg-ink-700')}>
            <MoodSticker mood={m.key} size={40} />
            {m.label}
          </button>
        ))}
      </div>
      <button type="button" aria-expanded={showMoreStyles} onClick={() => setShowMoreStyles((show) => !show)}
        className="w-full rounded-lg py-2 text-sm text-lav-200 hover:bg-white/5">
        👉 {showMoreStyles ? 'Hide styles' : 'See more styles'}
      </button>
      {showMoreStyles && (
        <div className="space-y-2 border-t border-white/10 pt-3">
          <p className="muted text-xs">Choose a sticker style for moods throughout the app.</p>
          <div className="grid grid-cols-2 gap-2">
            {STICKER_PACKS.map((pack) => (
              <button key={pack.id} type="button" aria-pressed={activePack === pack.id} disabled={savingPack}
                onClick={() => void choosePack(pack.id)}
                className={cx('flex min-w-0 items-center gap-2 rounded-xl border p-2 text-left text-sm transition disabled:opacity-60', activePack === pack.id ? 'border-lav-400 bg-lav-500/20 text-lav-100' : 'border-white/10 hover:bg-white/5')}>
                <span aria-hidden="true">{pack.icon}</span>
                <span className="min-w-0 flex-1 truncate">{pack.label}</span>
                <span className="flex shrink-0 -space-x-1">
                  {pack.stickers.slice(0, 3).map((sticker, index) => (
                    isImageSticker(sticker)
                      ? <Image key={sticker} src={sticker} alt="" width={24} height={24} unoptimized className="h-6 w-6 rounded-full bg-ink-800 object-contain" />
                      : <span key={`${pack.id}-${index}`} className="text-base">{sticker}</span>
                  ))}
                </span>
              </button>
            ))}
          </div>
          {savingPack && <p role="status" className="muted text-xs">Saving sticker style…</p>}
          {error && <p role="alert" className="text-xs text-red-300">{error}</p>}
        </div>
      )}
    </div>
  )
}
