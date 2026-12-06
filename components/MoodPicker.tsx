'use client'
import { MOODS } from '@/lib/moods'
import MoodSticker from '@/components/MoodSticker'
import { cx } from '@/lib/utils'

export default function MoodPicker({ value, onChange }: { value: string | null; onChange: (k: string | null) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {MOODS.map((m) => (
        <button key={m.key} type="button" onClick={() => onChange(value === m.key ? null : m.key)} title={m.label}
          className={cx('flex flex-col items-center rounded-xl border px-3 py-2 text-xs transition', value === m.key ? 'border-lav-400 bg-lav-500/20 text-lav-200' : 'border-ink-600 muted hover:bg-ink-700')}>
          <MoodSticker mood={m.key} size={40} />
          {m.label}
        </button>
      ))}
    </div>
  )
}
