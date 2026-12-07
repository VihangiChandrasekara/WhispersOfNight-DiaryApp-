import type { Metadata, Viewport } from 'next'
import './globals.css'
import PwaRegister from '@/components/PwaRegister'

export const metadata: Metadata = {
  title: 'Whispers of Night',
  description: 'Write • Reflect • Remember - your private digital diary.',
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, title: 'Whispers of Night', statusBarStyle: 'black-translucent' },
  other: { 'mobile-web-app-capable': 'yes' },
  icons: { icon: '/icons/whispers-book-logo-192.png', apple: '/icons/whispers-book-logo-192.png' },
}
export const viewport: Viewport = { themeColor: '#080617', width: 'device-width', initialScale: 1 }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* App Router root layout shares this stylesheet across every route. */}
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link href="https://fonts.googleapis.com/css2?family=Caveat:wght@400..700&family=Dancing+Script:wght@400..700&family=Lora:wght@400..700&family=Playfair+Display:wght@400..700&family=Poppins:wght@400..700&family=Special+Elite&display=swap" rel="stylesheet" />
      </head>
      <body>
        {children}
        <PwaRegister />
      </body>
    </html>
  )
}
