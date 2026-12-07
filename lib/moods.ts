export const MOODS = [
  {
    key: "happy",
    sticker: "/stickers/emoji/01.webp",
    label: "Happy",
    score: 5,
    color: "#facc15",
  },
  {
    key: "excited",
    sticker: "/stickers/emoji/02.webp",
    label: "Excited",
    score: 5,
    color: "#fb923c",
  },
  {
    key: "calm",
    sticker: "/stickers/emoji/03.webp",
    label: "Calm",
    score: 4,
    color: "#5eead4",
  },
  {
    key: "grateful",
    sticker: "/stickers/emoji/04.webp",
    label: "Grateful",
    score: 4,
    color: "#f9a8d4",
  },
  {
    key: "neutral",
    sticker: "/stickers/emoji/05.webp",
    label: "Neutral",
    score: 3,
    color: "#94a3b8",
  },
  {
    key: "tired",
    sticker: "/stickers/emoji/06.webp",
    label: "Tired",
    score: 2,
    color: "#a78bfa",
  },
  {
    key: "anxious",
    sticker: "/stickers/emoji/07.webp",
    label: "Anxious",
    score: 2,
    color: "#60a5fa",
  },
  {
    key: "sad",
    sticker: "/stickers/emoji/08.webp",
    label: "Sad",
    score: 1,
    color: "#38bdf8",
  },
  {
    key: "angry",
    sticker: "/stickers/emoji/09.webp",
    label: "Angry",
    score: 1,
    color: "#f87171",
  },
] as const;

export const moodOf = (key?: string | null) => MOODS.find((m) => m.key === key);

export const FONTS = [
  { key: "lora", label: "Lora", css: '"Lora", Georgia, serif' },
  {
    key: "playfair",
    label: "Playfair Display",
    css: '"Playfair Display", Georgia, serif',
  },
  { key: "caveat", label: "Caveat", css: '"Caveat", cursive' },
  {
    key: "dancing-script",
    label: "Dancing Script",
    css: '"Dancing Script", cursive',
  },
  { key: "poppins", label: "Poppins", css: '"Poppins", system-ui, sans-serif' },
  {
    key: "special-elite",
    label: "Special Elite",
    css: '"Special Elite", "Courier New", monospace',
  },
] as const;
export const DIARY_FONTS = FONTS;
const LEGACY_FONTS = [
  { key: "serif", css: 'Georgia, "Times New Roman", serif' },
  { key: "sans", css: "Inter, system-ui, sans-serif" },
  {
    key: "hand",
    css: '"Segoe Print", "Bradley Hand", "Comic Sans MS", cursive',
  },
  { key: "mono", css: '"Courier New", ui-monospace, monospace' },
] as const;
export const fontCss = (k?: string | null) =>
  [...FONTS, ...LEGACY_FONTS].find((f) => f.key === k)?.css ?? FONTS[0].css;

export const BACKGROUNDS = [
  {
    key: "night",
    label: "Night Sky",
    preview: "url('/icons/night-sky-background.webp') center/cover",
    css: "linear-gradient(rgba(8,6,25,.38),rgba(8,6,25,.58)),url('/icons/night-sky-background.webp') center/cover",
  },
  {
    key: "aurora",
    label: "Aurora",
    preview: "url('/themes/Aurora.png') center/cover",
    css: "linear-gradient(rgba(8,6,25,.38),rgba(8,6,25,.58)),url('/themes/aurora.svg') center/cover",
  },
  {
    key: "ocean",
    label: "Ocean",
    preview: "url('/themes/ocean.svg') center/cover",
    css: "linear-gradient(rgba(8,20,34,.28),rgba(8,20,34,.48)),url('/themes/ocean.svg') center/cover",
  },
  {
    key: "forest",
    label: "Forest",
    preview: "url('/themes/forest.svg') center/cover",
    css: "linear-gradient(rgba(8,20,16,.35),rgba(8,20,16,.55)),url('/themes/forest.svg') center/cover",
  },
  {
    key: "rose",
    label: "Sakura",
    preview: "url('/themes/sakura.svg') center/cover",
    css: "linear-gradient(rgba(55,20,48,.22),rgba(55,20,48,.4)),url('/themes/sakura.svg') center/cover",
  },
  {
    key: "paper",
    label: "Paper",
    preview: "url('/themes/paper.svg') center/cover",
    css: "linear-gradient(rgba(255,250,238,.18),rgba(255,250,238,.28)),url('/themes/paper.svg') center/cover",
    light: true,
  },
  {
    key: "alpine",
    label: "Alpine",
    preview: "url('/themes/alpine.svg') center/cover",
    css: "linear-gradient(rgba(244,249,255,.18),rgba(244,249,255,.3)),url('/themes/alpine.svg') center/cover",
    light: true,
  },
  {
    key: "meadow",
    label: "Meadow",
    preview: "url('/themes/meadow.svg') center/cover",
    css: "linear-gradient(rgba(245,255,242,.12),rgba(245,255,242,.22)),url('/themes/meadow.svg') center/cover",
    light: true,
  },
] as const;
export const bgOf = (k?: string | null) =>
  BACKGROUNDS.find((b) => b.key === k) ?? BACKGROUNDS[0];

export const STICKERS = [
  "🌙",
  "⭐",
  "🌸",
  "🍀",
  "☕",
  "📚",
  "🎧",
  "✈️",
  "🌧️",
  "🔥",
  "💜",
  "🎉",
  "🐾",
  "🌈",
  "🍰",
  "🧘",
];
