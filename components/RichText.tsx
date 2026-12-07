'use client'
import { useEffect, useRef } from 'react'
import {
  AlignCenter, AlignLeft, AlignRight, Bold, Eraser, Heading2, Highlighter,
  Italic, List, ListOrdered, Quote, Underline,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

const TEXT_COLORS = [
  { label: 'White', value: '#f8fafc' },
  { label: 'Lavender', value: '#c4b5fd' },
  { label: 'Pink', value: '#f9a8d4' },
  { label: 'Peach', value: '#fdba74' },
  { label: 'Yellow', value: '#fde68a' },
  { label: 'Mint', value: '#86efac' },
  { label: 'Blue', value: '#93c5fd' },
]

export default function RichText({ html, onChange, fontFamily, light }: { html: string; onChange: (h: string) => void; fontFamily?: string; light?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const loaded = useRef(false)
  const savedSelection = useRef<Range | null>(null)

  useEffect(() => {
    if (ref.current && !loaded.current) { ref.current.innerHTML = html; loaded.current = true }
  }, [html])

  const rememberSelection = () => {
    const selection = window.getSelection()
    if (selection?.rangeCount && ref.current?.contains(selection.anchorNode)) {
      savedSelection.current = selection.getRangeAt(0).cloneRange()
    }
  }

  const cmd = (command: string, value?: string) => {
    ref.current?.focus()
    if (savedSelection.current) {
      const selection = window.getSelection()
      selection?.removeAllRanges()
      selection?.addRange(savedSelection.current)
      savedSelection.current = null
    }
    document.execCommand(command, false, value)
    onChange(ref.current?.innerHTML ?? '')
  }

  const B = ({ c, v, icon: I, label }: { c: string; v?: string; icon: LucideIcon; label: string }) => (
    <button type="button" aria-label={label} title={label} onMouseDown={(e) => e.preventDefault()} onClick={() => cmd(c, v)} className="rounded-lg p-2 hover:bg-black/20"><I size={16} /></button>
  )

  return (
    <div className="flex flex-col">
      <div className="writer-format-toolbar order-2 z-20 -mx-1 mt-3 flex flex-nowrap items-center gap-0.5 overflow-x-auto rounded-xl border border-white/10 bg-ink-950/95 p-1 shadow-xl backdrop-blur md:mx-0">
        <B c="bold" icon={Bold} label="Bold" />
        <B c="italic" icon={Italic} label="Italic" />
        <B c="underline" icon={Underline} label="Underline" />
        <select aria-label="Font size" defaultValue="3" onMouseDown={rememberSelection} onFocus={rememberSelection} onChange={(e) => cmd('fontSize', e.target.value)} className="h-9 rounded-lg border border-white/10 bg-ink-800 px-2 text-xs text-slate-200">
          <option value="2">Small</option>
          <option value="3">Medium</option>
          <option value="4">Large</option>
          <option value="5">Extra Large</option>
        </select>
        <span role="group" aria-label="Text colour" className="flex shrink-0 items-center gap-1 px-1">
          <span className="muted text-xs">Text</span>
          {TEXT_COLORS.map((color) => (
            <button key={color.value} type="button" aria-label={`${color.label} text`} title={`${color.label} text`} onMouseDown={(e) => e.preventDefault()} onClick={() => cmd('foreColor', color.value)}
              className="h-5 w-5 rounded-full border border-white/30" style={{ backgroundColor: color.value }} />
          ))}
        </span>
        <B c="hiliteColor" v="#fde68a" icon={Highlighter} label="Highlight yellow" />
        <B c="justifyLeft" icon={AlignLeft} label="Align left" />
        <B c="justifyCenter" icon={AlignCenter} label="Align center" />
        <B c="justifyRight" icon={AlignRight} label="Align right" />
        <B c="formatBlock" v="h2" icon={Heading2} label="Heading" />
        <B c="insertUnorderedList" icon={List} label="Bullets" />
        <B c="insertOrderedList" icon={ListOrdered} label="Numbered" />
        <B c="formatBlock" v="blockquote" icon={Quote} label="Quote" />
        <B c="removeFormat" icon={Eraser} label="Clear formatting" />
      </div>
      <div ref={ref} className="rich order-1" contentEditable suppressContentEditableWarning data-placeholder="Start writing here…"
        style={{ fontFamily, color: light ? '#2b2417' : undefined }}
        onMouseUp={rememberSelection}
        onKeyUp={rememberSelection}
        onBlur={rememberSelection}
        onInput={() => onChange(ref.current?.innerHTML ?? '')} />
    </div>
  )
}
