import { Plus } from 'lucide-react'
import { useState, type FormEvent } from 'react'

import type { PriorityLevel, Section } from '../types'

interface QuickCaptureProps {
  sections: Section[]
  onCreate: (data: {
    title: string
    section_id: number
    priority: PriorityLevel
    tags: string[]
  }) => Promise<void>
}

export function QuickCapture({ sections, onCreate }: QuickCaptureProps) {
  const [title, setTitle] = useState('')
  const [sectionId, setSectionId] = useState<number | ''>('')
  const [priority, setPriority] = useState<PriorityLevel>('P2')
  const [tagsInput, setTagsInput] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const effectiveSectionId = sectionId === '' ? sections[0]?.id : sectionId

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!title.trim() || effectiveSectionId === undefined) return
    setSubmitting(true)
    try {
      const tags = tagsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
      await onCreate({
        title: title.trim(),
        section_id: effectiveSectionId,
        priority,
        tags,
      })
      setTitle('')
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
        type="text"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Capture a task..."
        className="min-w-60 flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500"
      />
      <select
        value={effectiveSectionId ?? ''}
        onChange={(e) => setSectionId(Number(e.target.value))}
        className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm text-slate-700 outline-none focus:border-indigo-500"
      >
        {sections.map((section) => (
          <option key={section.id} value={section.id}>
            {section.name}
          </option>
        ))}
      </select>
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
        className="w-44 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 outline-none focus:border-indigo-500"
      />
      <button
        type="submit"
        disabled={submitting || !title.trim() || effectiveSectionId === undefined}
        className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:opacity-50"
      >
        <Plus className="h-4 w-4" />
        Add
      </button>
    </form>
  )
}
