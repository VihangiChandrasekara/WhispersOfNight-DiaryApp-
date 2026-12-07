import { MOODS, STICKERS } from '@/lib/moods'

const imageStickers = (pack: string, count: number, extension = 'webp') =>
  Array.from({ length: count }, (_, index) => `/stickers/${pack}/${String(index + 1).padStart(2, '0')}.${extension}`)
const unicornStickers = [
  ...Array.from({ length: 12 }, (_, index) => `/stickers/unicorn/mood-${String(index + 1).padStart(2, '0')}.png`),
  ...imageStickers('unicorn', 10),
]
const ghostStickers = imageStickers('ghost', 12, 'png')

export const STICKER_PACKS = [
  { id: 'journal', label: 'Journal', icon: '🌙', stickers: STICKERS },
  { id: 'emoji', label: 'Emoji', icon: '✨', stickers: imageStickers('emoji', 14) },
  { id: 'frog', label: 'Frogs', icon: '🐸', stickers: imageStickers('frog', 12) },
  { id: 'unicorn', label: 'Unicorns', icon: '🦄', stickers: unicornStickers },
  { id: 'ghost', label: 'Ghosts', icon: '👻', stickers: ghostStickers },
] as const

const unicornMoodStickers: Record<string, string> = {
  happy: '/stickers/unicorn/mood-01.png',
  excited: '/stickers/unicorn/mood-02.png',
  calm: '/stickers/unicorn/mood-03.png',
  grateful: '/stickers/unicorn/mood-04.png',
  neutral: '/stickers/unicorn/mood-05.png',
  tired: '/stickers/unicorn/mood-06.png',
  anxious: '/stickers/unicorn/mood-07.png',
  sad: '/stickers/unicorn/mood-08.png',
  angry: '/stickers/unicorn/mood-09.png',
  confident: '/stickers/unicorn/mood-10.png',
  confused: '/stickers/unicorn/mood-11.png',
  surprised: '/stickers/unicorn/mood-12.png',
}

export const moodStickerFor = (moodKey?: string | null, packId?: string | null) => {
  const moodIndex = MOODS.findIndex((mood) => mood.key === moodKey)
  if (moodIndex < 0) return null
  const pack = STICKER_PACKS.find((item) => item.id === packId) ?? STICKER_PACKS[1]
  if (pack.id === 'unicorn') return unicornMoodStickers[moodKey ?? '']
  return pack.stickers[moodIndex % pack.stickers.length]
}

const imageStickerPaths = new Set(
  STICKER_PACKS.flatMap((pack) => pack.stickers).filter((sticker) => sticker.startsWith('/stickers/')),
)

export const isImageSticker = (sticker: string) => imageStickerPaths.has(sticker)