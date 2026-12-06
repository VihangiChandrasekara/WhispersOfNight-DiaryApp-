'use client'
import { useState } from 'react'
import EntryEditor from '@/components/EntryEditor'

export default function NewEntry({ searchParams }: { searchParams: { date?: string; title?: string } }) {
  const [id] = useState(() => crypto.randomUUID())
  const date = /^\d{4}-\d{2}-\d{2}$/.test(searchParams.date ?? '') ? searchParams.date : undefined
  return <EntryEditor entryId={id} isNew initialDate={date} initialTitle={searchParams.title} />
}
