'use client'
import { useEffect, useState } from 'react'
import Image from 'next/image'
import { moodStickerFor } from '@/lib/stickers'
import { cx } from '@/lib/utils'

export default function MoodSticker({ mood, size = 24, className }: {
  mood?: string | null
  size?: number
  className?: string
}) {
  const [pack, setPack] = useState('emoji')

  useEffect(() => {
    const syncPack = () => setPack(document.documentElement.dataset.moodPack ?? 'emoji')
    syncPack()
    window.addEventListener('mood-pack-change', syncPack)
    return () => window.removeEventListener('mood-pack-change', syncPack)
  }, [])

  const sticker = moodStickerFor(mood, pack)
  if (!sticker) return null
  if (!sticker.startsWith('/stickers/')) {
    return <span aria-hidden="true" className={cx('inline-flex shrink-0 items-center justify-center', className)} style={{ width: size, height: size, fontSize: size * 0.82 }}>{sticker}</span>
  }

  return <Image src={sticker} alt="" aria-hidden="true" width={size} height={size} unoptimized className={cx('shrink-0 object-contain', className)} style={{ width: size, height: size }} />
}
