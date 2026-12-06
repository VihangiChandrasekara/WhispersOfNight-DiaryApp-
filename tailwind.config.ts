import type { Config } from 'tailwindcss'

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: { 950: '#080617', 900: '#0d0920', 800: '#15102d', 700: '#21193f', 600: '#33265d', 500: '#493a73' },
        lav: { 200: '#efe8ff', 300: '#d9c8ff', 400: '#bd95ff', 500: '#a458f4', 600: '#843fdb' },
      },
      fontFamily: { display: ['Georgia', 'serif'] },
    },
  },
  plugins: [],
}
export default config
