'use client'
import { useState } from 'react'
import Image from 'next/image'
import { isImageSticker, STICKER_PACKS } from '@/lib/stickers'
import { cx } from '@/lib/utils'

export function StickerTray({ stickers, onRemove, size = 'medium' }: {
  stickers: string[]
  onRemove?: (index: number) => void
  size?: 'small' | 'medium' | 'large'
}) {
  if (!stickers.length) return null
  const imageSize = size === 'small' ? 28 : size === 'large' ? 56 : 40
  const textSize = size === 'small' ? 'text-xl' : size === 'large' ? 'text-4xl' : 'text-3xl'

  return (
    <div className="flex flex-wrap items-center gap-2">
      {stickers.map((sticker, index) => {
        const content = isImageSticker(sticker)
          ? <Image src={sticker} alt={`Sticker ${index + 1}`} width={imageSize} height={imageSize} unoptimized className="h-full w-full object-contain" />
          : <span className={textSize}>{sticker}</span>
        const className = cx(
          'inline-flex items-center justify-center',
          isImageSticker(sticker) && 'overflow-hidden rounded-lg',
          onRemove && 'rounded-lg p-1 transition hover:bg-white/10',
        )

        return onRemove ? (
          <button key={`${sticker}-${index}`} type="button" className={className} onClick={() => onRemove(index)} title="Remove sticker" aria-label={`Remove sticker ${index + 1}`}
            style={{ width: imageSize, height: imageSize }}>
            {content}
          </button>
        ) : (
          <span key={`${sticker}-${index}`} className={className} style={{ width: imageSize, height: imageSize }}>{content}</span>
        )
      })}
    </div>
  )
}

export default function StickerPicker({ onSelect, selectedCount, maxStickers = 12 }: {
  onSelect: (sticker: string) => void
  selectedCount: number
  maxStickers?: number
}) {
  const [activePack, setActivePack] = useState<string>(STICKER_PACKS[0].id)
  const pack = STICKER_PACKS.find((item) => item.id === activePack) ?? STICKER_PACKS[0]
  const atLimit = selectedCount >= maxStickers

  return (
    <div className="rounded-xl border border-white/10 bg-black/15 p-3">
      <div role="tablist" aria-label="Sticker packs" className="mb-3 flex gap-2 overflow-x-auto">
        {STICKER_PACKS.map((item) => (
          <button key={item.id} type="button" role="tab" aria-selected={activePack === item.id} onClick={() => setActivePack(item.id)}
            className={cx('shrink-0 rounded-lg border px-3 py-1.5 text-sm transition', activePack === item.id ? 'border-lav-400 bg-lav-500/20 text-white' : 'border-white/10 text-slate-300 hover:bg-white/5')}>
            <span aria-hidden="true">{item.icon}</span> {item.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" aria-label={`${pack.label} stickers`} className="grid grid-cols-5 gap-2 sm:grid-cols-7">
        {pack.stickers.map((sticker, index) => (
          <button key={sticker} type="button" disabled={atLimit} onClick={() => onSelect(sticker)}
            className="flex aspect-square items-center justify-center rounded-xl border border-transparent bg-white/5 p-2 transition hover:border-lav-400/50 hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40"
            title={isImageSticker(sticker) ? `${pack.label} sticker ${index + 1}` : `Add ${sticker}`} aria-label={isImageSticker(sticker) ? `Add ${pack.label} sticker ${index + 1}` : `Add ${sticker}`}>
            {isImageSticker(sticker)
              ? <Image src={sticker} alt="" width={64} height={64} unoptimized className="h-full w-full object-contain" />
              : <span className="text-2xl">{sticker}</span>}
          </button>
        ))}
      </div>
      <p className="muted mt-2 text-xs">{selectedCount}/{maxStickers} stickers selected</p>
    </div>
  )
}
