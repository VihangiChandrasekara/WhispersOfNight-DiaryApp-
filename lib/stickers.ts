import { STICKERS } from '@/lib/moods'

const imageStickers = (pack: string, count: number) =>
  Array.from({ length: count }, (_, index) => `/stickers/${pack}/${String(index + 1).padStart(2, '0')}.webp`)

export const STICKER_PACKS = [
  { id: 'journal', label: 'Journal', icon: '🌙', stickers: STICKERS },
  { id: 'emoji', label: 'Emoji', icon: '✨', stickers: imageStickers('emoji', 14) },
  { id: 'frog', label: 'Frogs', icon: '🐸', stickers: imageStickers('frog', 12) },
  { id: 'unicorn', label: 'Unicorns', icon: '🦄', stickers: imageStickers('unicorn', 10) },
] as const

const imageStickerPaths = new Set(
  STICKER_PACKS.flatMap((pack) => pack.stickers).filter((sticker) => sticker.startsWith('/stickers/')),
)

export const isImageSticker = (sticker: string) => imageStickerPaths.has(sticker)