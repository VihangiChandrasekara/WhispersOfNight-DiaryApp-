import { createClient } from '@/lib/supabase/client'
import { getActiveVault } from '@/lib/e2ee'
import { setEncryptedMood } from '@/lib/e2ee-data'

export const stripHtml = (html: string) =>
  (html || '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|h\d)>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim()

export const wordCount = (html: string) => {
  const t = stripHtml(html)
  return t ? t.split(/\s+/).length : 0
}

export async function signedUrl(bucket: string, path: string | null | undefined, seconds = 3600) {
  if (!path) return null
  const { data } = await createClient().storage.from(bucket).createSignedUrl(path, seconds)
  return data?.signedUrl ?? null
}

export const todayStr = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Consecutive-day writing streak ending today (or yesterday). */
export function computeStreak(dates: string[]) {
  const set = new Set(dates)
  const d = new Date()
  const fmt = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
  if (!set.has(fmt(d))) d.setDate(d.getDate() - 1)
  let n = 0
  while (set.has(fmt(d))) {
    n++
    d.setDate(d.getDate() - 1)
  }
  return n
}

export async function syncDailyMood(userId: string, date: string, mood: string | null) {
  await setEncryptedMood(userId, getActiveVault(userId), date, mood)
}

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ')

/** Remove scripts, iframes, event handlers and javascript: URLs from user HTML. */
export function sanitizeHtml(html: string) {
  if (typeof window === 'undefined') return stripHtml(html)
  const doc = new DOMParser().parseFromString(html || '', 'text/html')
  doc.querySelectorAll('script,style,iframe,object,embed,link,meta,form,img,video,audio').forEach((n) => n.remove())
  const isSafeColor = (value: string) =>
    /^(#[\da-f]{3,8}|rgba?\(\s*[\d.,%/\s]+\)|hsla?\(\s*[\d.,%/\s]+\)|[a-z]{1,20})$/i.test(value)
  const alignments = new Set(['left', 'center', 'right', 'justify'])
  const fontSizes = new Set(['2', '3', '4', '5'])
  doc.body.querySelectorAll('*').forEach((el) => {
    const styles: string[] = []
    const style = (el as HTMLElement).style
    if (isSafeColor(style.color)) styles.push(`color: ${style.color}`)
    if (isSafeColor(style.backgroundColor)) styles.push(`background-color: ${style.backgroundColor}`)
    if (alignments.has(style.textAlign)) styles.push(`text-align: ${style.textAlign}`)

    for (const a of Array.from(el.attributes)) {
      const name = a.name.toLowerCase()
      if (name.startsWith('on') || name === 'style' || /^\s*javascript:/i.test(a.value)) {
        el.removeAttribute(a.name)
      } else if (el.tagName === 'FONT' && name === 'size' && fontSizes.has(a.value)) {
        continue
      } else if (el.tagName === 'FONT' && name === 'color' && isSafeColor(a.value)) {
        continue
      } else if (name === 'align' && alignments.has(a.value.toLowerCase())) {
        continue
      } else if (el.tagName === 'FONT' || name === 'align') {
        el.removeAttribute(a.name)
      }
    }
    if (styles.length) el.setAttribute('style', styles.join('; '))
  })
  return doc.body.innerHTML
}
