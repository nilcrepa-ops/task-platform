import { Archive, GripVertical, Pencil, Check, X } from 'lucide-react'
import { useState } from 'react'

import type { PriorityLevel, Section, Stage, Task } from '../types'

const PRIORITY_STYLES: Record<PriorityLevel, string> = {
  P0: 'bg-rose-100 text-rose-700 border-rose-200',
  P1: 'bg-amber-100 text-amber-800 border-amber-200',
  P2: 'bg-sky-100 text-sky-700 border-sky-200',
  P3: 'bg-slate-100 text-slate-600 border-slate-200',
}

interface SectionListProps {
  sections: Section[]
  tasks: Task[]
  stagesById: Map<number, Stage>
  stagesByWorkflow: Map<number, Stage[]>
  onSelectTask: (taskId: number) => void
  onMoveStage: (taskId: number, stageId: number) => Promise<void>
  onReorderTask: (taskId: number, newPosition: number) => Promise<void>
  onRenameSection: (sectionId: number, name: string) => Promise<void>
  onArchiveSection: (sectionId: number) => Promise<void>
}

export function SectionList({
  sections,
  tasks,
  stagesById,
  stagesByWorkflow,
  onSelectTask,
  onMoveStage,
  onReorderTask,
  onRenameSection,
  onArchiveSection,
}: SectionListProps) {
  const [draggedTaskId, setDraggedTaskId] = useState<number | null>(null)
  const [editingSectionId, setEditingSectionId] = useState<number | null>(null)
  const [editingName, setEditingName] = useState('')

  function startRename(section: Section) {
    setEditingSectionId(section.id)
    setEditingName(section.name)
  }

  async function saveRename(sectionId: number) {
    if (!editingName.trim()) return
    await onRenameSection(sectionId, editingName.trim())
    setEditingSectionId(null)
  }

  return (
    <div className="space-y-5">
      {sections.map((section) => {
        const sectionTasks = tasks
          .filter((t) => t.section_id === section.id)
          .sort((a, b) => a.position - b.position || a.id - b.id)

        return (
          <section
            key={section.id}
            className="rounded-xl border border-slate-200 bg-white shadow-sm"
          >
            <header className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <div className="flex items-center gap-2.5">
                <span
                  className="h-3 w-3 rounded-full"
                  style={{ backgroundColor: section.color }}
                />
                {editingSectionId === section.id ? (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={editingName}
                      onChange={(e) => setEditingName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') saveRename(section.id)
                        if (e.key === 'Escape') setEditingSectionId(null)
                      }}
                      className="rounded border border-indigo-400 px-2 py-0.5 text-sm font-semibold text-slate-900 outline-none"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={() => saveRename(section.id)}
                      className="rounded p-1 text-emerald-600 hover:bg-emerald-50"
                      title="Save name"
                    >
                      <Check className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingSectionId(null)}
                      className="rounded p-1 text-slate-400 hover:bg-slate-100"
                      title="Cancel"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <h2 className="text-sm font-semibold text-slate-900">{section.name}</h2>
                )}
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                  {sectionTasks.length}
                </span>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => startRename(section)}
                  className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  title="Rename section"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onArchiveSection(section.id)}
                  className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-rose-600"
                  title="Archive section"
                >
                  <Archive className="h-3.5 w-3.5" />
                </button>
              </div>
            </header>

            {sectionTasks.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-slate-400">
                No tasks in this section yet.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {sectionTasks.map((task) => {
                  const currentStage = stagesById.get(task.current_stage_id)
                  const workflowStages = stagesByWorkflow.get(task.workflow_id) ?? []

                  return (
                    <li
                      key={task.id}
                      draggable
                      onDragStart={() => setDraggedTaskId(task.id)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => {
                        if (draggedTaskId !== null && draggedTaskId !== task.id) {
                          onReorderTask(draggedTaskId, task.position)
                        }
                        setDraggedTaskId(null)
                      }}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 transition hover:bg-slate-50"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <GripVertical className="h-4 w-4 shrink-0 cursor-grab text-slate-300" />
                        <span className="shrink-0 font-mono text-xs text-slate-400">
                          #{task.id}
                        </span>
                        <button
                          type="button"
                          onClick={() => onSelectTask(task.id)}
                          className="truncate text-left text-sm font-medium text-slate-900 hover:text-indigo-600"
                        >
                          {task.title}
                        </button>
                        <div className="flex flex-wrap items-center gap-1">
                          {task.tags.map((tag) => (
                            <span
                              key={tag.id}
                              className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600"
                            >
                              #{tag.name}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded border px-2 py-0.5 text-xs font-semibold ${PRIORITY_STYLES[task.priority]}`}
                        >
                          {task.priority}
                        </span>

                        <select
                          value={task.current_stage_id}
                          onChange={(e) => onMoveStage(task.id, Number(e.target.value))}
                          style={{
                            borderColor: currentStage?.color ?? '#cbd5e1',
                          }}
                          className="rounded-lg border bg-white px-2.5 py-1 text-xs font-medium text-slate-700 outline-none"
                        >
                          {workflowStages.map((stage) => (
                            <option key={stage.id} value={stage.id}>
                              {stage.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        )
      })}
    </div>
  )
}
