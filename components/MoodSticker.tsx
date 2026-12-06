'use client'
import Image from 'next/image'
import { moodOf } from '@/lib/moods'
import { cx } from '@/lib/utils'

export default function MoodSticker({ mood, size = 24, className }: {
  mood?: string | null
  size?: number
  className?: string
}) {
  const item = moodOf(mood)
  if (!item) return null

  return <Image src={item.sticker} alt="" aria-hidden="true" width={size} height={size} unoptimized className={cx('shrink-0 object-contain', className)} style={{ width: size, height: size }} />
}
