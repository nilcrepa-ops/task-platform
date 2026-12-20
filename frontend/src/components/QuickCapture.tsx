import { Plus } from 'lucide-react'
import { useState, type FormEvent, type RefObject } from 'react'

import type { PriorityLevel } from '../types'

interface QuickCaptureProps {
  titleInputRef?: RefObject<HTMLInputElement | null>
  onCreate: (data: {
    title: string
    description?: string
    priority: PriorityLevel
    tags: string[]
  }) => Promise<void>
}

export function QuickCapture({ titleInputRef, onCreate }: QuickCaptureProps) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [priority, setPriority] = useState<PriorityLevel>('P2')
  const [tagsInput, setTagsInput] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    setSubmitting(true)
    try {
      const tags = tagsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
      await onCreate({
        title: title.trim(),
        description: description.trim() || undefined,
        priority,
        tags,
      })
      setTitle('')
      setDescription('')
      setTagsInput('')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 shadow-sm"
    >
      <input
        ref={titleInputRef}
        type="text"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Task title..."
        className="min-w-48 flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500"
      />
      <input
        type="text"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder="Short description (optional)..."
        className="min-w-48 flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 outline-none focus:border-indigo-500"
      />
      <select
        value={priority}
        onChange={(e) => setPriority(e.target.value as PriorityLevel)}
        className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm font-medium text-slate-700 outline-none focus:border-indigo-500"
      >
        <option value="P0">P0 · Urgent</option>
        <option value="P1">P1 · High</option>
        <option value="P2">P2 · Normal</option>
        <option value="P3">P3 · Low</option>
      </select>
      <input
        type="text"
        value={tagsInput}
        onChange={(e) => setTagsInput(e.target.value)}
        placeholder="tags (comma separated)"
        className="w-40 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 outline-none focus:border-indigo-500"
      />
      <button
        type="submit"
        disabled={submitting || !title.trim()}
        className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:opacity-50"
      >
        <Plus className="h-4 w-4" />
        Add
      </button>
    </form>
  )
}
