'use client'
import { ChevronRight } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

export default function ProfileSettingRow({ icon: Icon, title, value, children }: {
  icon: LucideIcon
  title: string
  value: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <details className="profile-setting">
      <summary className="profile-setting-summary">
        <span className="profile-setting-icon"><Icon size={19} /></span>
        <span className="min-w-0 flex-1">
          <span className="block font-medium text-white">{title}</span>
          <span className="muted mt-0.5 flex items-center gap-1 truncate text-sm">{value}</span>
        </span>
        <ChevronRight className="profile-chevron shrink-0 text-lav-300" size={20} />
      </summary>
      <div className="profile-setting-editor">{children}</div>
    </details>
  )
}
