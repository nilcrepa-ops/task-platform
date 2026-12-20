import { Clock, MessageSquarePlus, Trash2, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'

import { api } from '../api'
import { STAGE_PALETTE } from '../palettes'
import type { PriorityLevel, Stage, TaskDetail, TaskNote } from '../types'

interface TaskDrawerProps {
  taskId: number
  stagesByWorkflow: Map<number, Stage[]>
  onClose: () => void
  onChanged: () => Promise<void>
}

export function TaskDrawer({
  taskId,
  stagesByWorkflow,
  onClose,
  onChanged,
}: TaskDrawerProps) {
  const [task, setTask] = useState<TaskDetail | null>(null)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [noteContent, setNoteContent] = useState('')
  const [groupByStage, setGroupByStage] = useState(false)
  const [loading, setLoading] = useState(true)

  const loadTask = useCallback(async () => {
    setLoading(true)
    try {
      const detail = await api.getTask(taskId)
      setTask(detail)
      setTitle(detail.title)
      setDescription(detail.description ?? '')
    } finally {
      setLoading(false)
    }
  }, [taskId])

  useEffect(() => {
    loadTask()
  }, [loadTask])

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  const notesByStage = useMemo(() => {
    if (!task) return []
    const groups = new Map<string, TaskNote[]>()
    for (const note of task.notes) {
      const existing = groups.get(note.stage_name_snapshot) ?? []
      existing.push(note)
      groups.set(note.stage_name_snapshot, existing)
    }
    return Array.from(groups.entries())
  }, [task])

  async function handleSaveMeta() {
    if (!task || !title.trim()) return
    await api.updateTask(task.id, {
      title: title.trim(),
      description: description.trim() || null,
    })
    await Promise.all([loadTask(), onChanged()])
  }

  async function handleAddNote(e: FormEvent) {
    e.preventDefault()
    if (!task || !noteContent.trim()) return
    await api.addTaskNote(task.id, noteContent.trim())
    setNoteContent('')
    await loadTask()
  }

  async function handleDelete() {
    if (!task) return
    await api.deleteTask(task.id)
    await onChanged()
    onClose()
  }

  const workflowStages = task ? stagesByWorkflow.get(task.workflow_id) ?? [] : []

  function getNoteStageBadgeClass(noteStageId: number | null, stageName: string): string {
    const matched =
      workflowStages.find((s) => s.id === noteStageId) ??
      workflowStages.find((s) => s.name === stageName)
    return matched ? STAGE_PALETTE[matched.category].pill : 'bg-slate-600 text-white'
  }

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-slate-900/30 backdrop-blur-[1px]">
      <div className="flex h-full w-full max-w-xl flex-col bg-white shadow-2xl">
        <header className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-600">
              #{taskId}
            </span>
            {task && (
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STAGE_PALETTE[task.current_stage.category].pill}`}
              >
                {task.current_stage.name}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleDelete}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
              title="Delete task"
            >
              <Trash2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              title="Close"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </header>

        {loading || !task ? (
          <p className="p-6 text-sm text-slate-400">Loading task details...</p>
        ) : (
          <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
            <div className="space-y-3">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                onBlur={handleSaveMeta}
                className="w-full rounded-lg border border-transparent px-2 py-1 text-base font-semibold text-slate-900 outline-none hover:border-slate-200 focus:border-indigo-500"
              />
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                onBlur={handleSaveMeta}
                rows={2}
                placeholder="Add description or context..."
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 outline-none focus:border-indigo-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1 text-xs font-medium text-slate-500">
                <span>Priority</span>
                <select
                  value={task.priority}
                  onChange={async (e) => {
                    await api.updateTask(task.id, {
                      priority: e.target.value as PriorityLevel,
                    })
                    await Promise.all([loadTask(), onChanged()])
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-sm text-slate-800 outline-none"
                >
                  <option value="P0">P0 · Urgent</option>
                  <option value="P1">P1 · High</option>
                  <option value="P2">P2 · Normal</option>
                  <option value="P3">P3 · Low</option>
                </select>
              </label>

              <label className="space-y-1 text-xs font-medium text-slate-500">
                <span>Status</span>
                <select
                  value={task.current_stage_id}
                  onChange={async (e) => {
                    await api.moveTaskStage(task.id, {
                      stage_id: Number(e.target.value),
                    })
                    await Promise.all([loadTask(), onChanged()])
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-sm text-slate-800 outline-none"
                >
                  {workflowStages.map((stage) => (
                    <option key={stage.id} value={stage.id}>
                      {stage.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <section className="space-y-3 border-t border-slate-100 pt-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">
                  Stage-Scoped Notes ({task.notes.length})
                </h3>
                <button
                  type="button"
                  onClick={() => setGroupByStage((prev) => !prev)}
                  className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  {groupByStage ? 'Chronological view' : 'Group by status'}
                </button>
              </div>

              <form onSubmit={handleAddNote} className="space-y-2">
                <textarea
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault()
                      if (noteContent.trim()) {
                        void handleAddNote(e)
                      }
                    }
                  }}
                  rows={2}
                  placeholder={`Write a note (Enter to save, Shift+Enter for newline · saved under "${task.current_stage.name}")...`}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={!noteContent.trim()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                  >
                    <MessageSquarePlus className="h-3.5 w-3.5" />
                    Save Note
                  </button>
                </div>
              </form>

              {task.notes.length === 0 ? (
                <p className="text-xs text-slate-400">No notes recorded yet.</p>
              ) : groupByStage ? (
                <div className="space-y-4">
                  {notesByStage.map(([stageName, stageNotes]) => (
                    <div key={stageName} className="space-y-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${getNoteStageBadgeClass(
                            stageNotes[0]?.stage_id ?? null,
                            stageName,
                          )}`}
                        >
                          {stageName}
                        </span>
                        <span className="text-xs text-slate-400">({stageNotes.length})</span>
                      </div>
                      <ul className="space-y-2">
                        {stageNotes.map((note) => (
                          <li
                            key={note.id}
                            className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-800"
                          >
                            <p className="whitespace-pre-wrap">{note.content}</p>
                            <p className="mt-1.5 text-[11px] text-slate-400">
                              {new Date(note.created_at).toLocaleString()}
                            </p>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              ) : (
                <ul className="space-y-2">
                  {task.notes.map((note) => (
                    <li
                      key={note.id}
                      className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-800"
                    >
                      <div className="mb-1 flex items-center justify-between text-[11px]">
                        <span
                          className={`rounded-full px-2 py-0.5 font-medium ${getNoteStageBadgeClass(
                            note.stage_id,
                            note.stage_name_snapshot,
                          )}`}
                        >
                          {note.stage_name_snapshot}
                        </span>
                        <span className="text-slate-400">
                          {new Date(note.created_at).toLocaleString()}
                        </span>
                      </div>
                      <p className="whitespace-pre-wrap">{note.content}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="space-y-2 border-t border-slate-100 pt-5">
              <h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                <Clock className="h-4 w-4 text-slate-400" />
                Status History
              </h3>
              <ul className="space-y-1.5 text-xs text-slate-600">
                {task.events.map((event) => (
                  <li key={event.id} className="flex items-center justify-between gap-2">
                    <span>
                      {event.from_stage_name
                        ? `${event.from_stage_name} -> ${event.to_stage_name}`
                        : `Created in ${event.to_stage_name}`}
                    </span>
                    <span className="text-slate-400">
                      {new Date(event.created_at).toLocaleString()}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        )}
      </div>
    </div>
  )
}
