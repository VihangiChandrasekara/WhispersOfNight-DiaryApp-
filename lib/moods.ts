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
  {
    key: "confident",
    sticker: "/stickers/emoji/10.webp",
    label: "Confident",
    score: 5,
    color: "#c084fc",
  },
  {
    key: "confused",
    sticker: "/stickers/emoji/11.webp",
    label: "Confused",
    score: 2,
    color: "#818cf8",
  },
  {
    key: "surprised",
    sticker: "/stickers/emoji/12.webp",
    label: "Surprised",
    score: 4,
    color: "#f472b6",
  },
] as const;

export const moodOf = (key?: string | null) => MOODS.find((m) => m.key === key);

export const FONTS = [
  { key: "lora", label: "Original", css: '"Lora", Georgia, serif' },
  {
    key: "playfair",
    label: "Classic serif",
    css: '"Playfair Display", Georgia, serif',
  },
  { key: "poppins", label: "Clean sans", css: '"Poppins", system-ui, sans-serif' },
  { key: "caveat", label: "Handwritten", css: '"Caveat", cursive' },
  {
    key: "special-elite",
    label: "Typewriter",
    css: '"Special Elite", "Courier New", monospace',
  },
] as const;
export const DIARY_FONTS = [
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
const LEGACY_FONTS = [
  { key: "serif", css: 'Georgia, "Times New Roman", serif' },
  { key: "sans", css: "Inter, system-ui, sans-serif" },
  {
    key: "hand",
    css: '"Segoe Print", "Bradley Hand", "Comic Sans MS", cursive',
  },
  { key: "mono", css: '"Courier New", ui-monospace, monospace' },
] as const;
export const appFontKey = (key?: string | null) => {
  const legacyKeys: Record<string, string> = {
    serif: "playfair",
    sans: "poppins",
    hand: "caveat",
    mono: "special-elite",
    "dancing-script": "lora",
  };
  const normalized = key ? legacyKeys[key] ?? key : "lora";
  return FONTS.some((font) => font.key === normalized) ? normalized : "lora";
};
export const fontCss = (k?: string | null) =>
  [...DIARY_FONTS, ...LEGACY_FONTS].find((f) => f.key === k)?.css ?? DIARY_FONTS[0].css;

const wallpaperBackground = (key: string, label: string, file: string, light = false) => {
  const image = `url('/wallpapers/${file}') center/cover`;
  const overlay = light
    ? "linear-gradient(rgba(255,250,238,.12),rgba(255,250,238,.2))"
    : "linear-gradient(rgba(8,6,25,.28),rgba(8,6,25,.42))";
  return { key, label, preview: image, css: `${overlay},${image}`, ...(light ? { light: true } : {}) };
};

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
  wallpaperBackground("wallpaper-beige-journal", "Beige Journal", "beige-journal.jpeg", true),
  wallpaperBackground("wallpaper-lavender-collage", "Lavender Collage", "lavender-collage.jpeg", true),
  wallpaperBackground("wallpaper-paper-texture", "Paper Texture", "paper-texture.jpeg", true),
  wallpaperBackground("wallpaper-purple-floral", "Purple Florals", "purple-floral-frame.jpeg", true),
  wallpaperBackground("wallpaper-smoky-frame", "Smoky Frame", "smoky-black-frame.jpeg"),
  wallpaperBackground("wallpaper-lanterns", "Hanging Lanterns", "hanging-lanterns.jpeg"),
  wallpaperBackground("wallpaper-beige-floral", "Beige Florals", "beige-floral.jpeg", true),
  wallpaperBackground("wallpaper-moon-cat", "Moonlit Cat", "moon-cat-night.jpeg"),
  wallpaperBackground("wallpaper-wood-lights", "Fairy Lights", "wood-fairy-lights.jpeg"),
  wallpaperBackground("wallpaper-burgundy-leaves", "Burgundy Leaves", "burgundy-leaves.jpeg"),
  wallpaperBackground("wallpaper-black-gold", "Black & Gold", "black-gold-celestial.jpeg"),
  wallpaperBackground("wallpaper-spiderweb", "Spiderweb Paper", "spiderweb-paper.jpeg", true),
  wallpaperBackground("wallpaper-red-sword", "Red Sword", "red-sword.jpeg"),
  wallpaperBackground("wallpaper-red-lightning", "Red Lightning", "red-lightning.jpeg"),
  wallpaperBackground("wallpaper-red-sun", "Red Sun", "red-sun-mountain.jpeg"),
  wallpaperBackground("wallpaper-gold-eclipse", "Gold Eclipse", "gold-eclipse.jpeg"),
  wallpaperBackground("wallpaper-aurora-lake", "Aurora Lake", "aurora-mountain-lake.png"),
  wallpaperBackground("wallpaper-violet-ocean", "Violet Ocean", "moonlit-violet-ocean.png"),
  wallpaperBackground("wallpaper-violet-lake", "Violet Mountain Lake", "moonlit-violet-mountain-lake.png"),
  wallpaperBackground("wallpaper-starry-lake", "Starry Purple Lake", "starry-purple-lake.png"),
] as const;
export const bgOf = (k?: string | null) =>
  BACKGROUNDS.find((b) => b.key === k) ?? BACKGROUNDS[0];
export const customBackgroundPath = (value?: string | null) =>
  value?.startsWith("custom:") ? value.slice("custom:".length) : null;
export const customBackgroundValue = (path: string) => `custom:${path}`;
export const customBackgroundCss = (url: string) =>
  `linear-gradient(rgba(8,6,25,.28),rgba(8,6,25,.42)),url("${url}") center/cover`;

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
