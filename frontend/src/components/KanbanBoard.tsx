import { Calendar } from 'lucide-react'
import { useState } from 'react'

import { PRIORITY_PALETTE, STAGE_PALETTE } from '../palettes'
import type { Stage, Task } from '../types'

interface KanbanBoardProps {
  stages: Stage[]
  tasks: Task[]
  selectedIds: Set<number>
  selectionMode: boolean
  onToggleSelect: (taskId: number) => void
  onSelectTask: (taskId: number) => void
  onMoveStage: (taskId: number, stageId: number) => Promise<void>
}

function formatCreatedDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  })
}

export function KanbanBoard({
  stages,
  tasks,
  selectedIds,
  selectionMode,
  onToggleSelect,
  onSelectTask,
  onMoveStage,
}: KanbanBoardProps) {
  const [draggedTaskId, setDraggedTaskId] = useState<number | null>(null)
  const [dropStageId, setDropStageId] = useState<number | null>(null)

  const sortedStages = [...stages].sort((a, b) => a.position - b.position || a.id - b.id)

  async function handleDrop(targetStageId: number) {
    if (draggedTaskId === null) return
    const task = tasks.find((t) => t.id === draggedTaskId)
    setDraggedTaskId(null)
    setDropStageId(null)
    if (!task || task.current_stage_id === targetStageId) return
    await onMoveStage(task.id, targetStageId)
  }

  return (
    <div className="flex gap-4 overflow-x-auto pb-4">
      {sortedStages.map((stage) => {
        const stageTheme = STAGE_PALETTE[stage.category]
        const columnTasks = tasks
          .filter((t) => t.current_stage_id === stage.id)
          .sort((a, b) => a.position - b.position || a.id - b.id)
        const isDropTarget = dropStageId === stage.id

        return (
          <section
            key={stage.id}
            onDragOver={(e) => {
              e.preventDefault()
              if (dropStageId !== stage.id) setDropStageId(stage.id)
            }}
            onDragLeave={() => {
              if (dropStageId === stage.id) setDropStageId(null)
            }}
            onDrop={() => handleDrop(stage.id)}
            className={`flex min-h-[28rem] min-w-[260px] flex-1 flex-col rounded-xl border border-slate-200 bg-slate-100/60 transition ${
              isDropTarget ? `ring-2 ${stageTheme.dropRing}` : ''
            }`}
          >
            <header
              className={`flex items-center justify-between rounded-t-xl border-b px-3.5 py-2.5 ${stageTheme.headerBg}`}
            >
              <div className="flex items-center gap-2">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: stageTheme.dot }}
                />
                <h2 className="text-sm font-semibold text-slate-900">{stage.name}</h2>
              </div>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${stageTheme.pill}`}
              >
                {columnTasks.length}
              </span>
            </header>

            <div className="flex flex-1 flex-col gap-2.5 p-2.5">
              {columnTasks.length === 0 ? (
                <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-slate-200 p-4 text-center text-xs text-slate-400">
                  Drop task here
                </div>
              ) : (
                columnTasks.map((task) => {
                  const priorityTheme = PRIORITY_PALETTE[task.priority]
                  const isSelected = selectedIds.has(task.id)
                  return (
                    <article
                      key={task.id}
                      draggable={!selectionMode}
                      onDragStart={() => setDraggedTaskId(task.id)}
                      onDragEnd={() => {
                        setDraggedTaskId(null)
                        setDropStageId(null)
                      }}
                      onClick={() => {
                        if (selectionMode) {
                          onToggleSelect(task.id)
                        } else {
                          onSelectTask(task.id)
                        }
                      }}
                      className={`group cursor-pointer rounded-xl border p-3 shadow-xs transition hover:shadow-sm ${priorityTheme.card} ${
                        isSelected ? 'ring-2 ring-indigo-500' : ''
                      } ${draggedTaskId === task.id ? 'opacity-50' : ''}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => onToggleSelect(task.id)}
                            onClick={(e) => e.stopPropagation()}
                            aria-label={`Select task #${task.id}`}
                            className={`h-3.5 w-3.5 cursor-pointer rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 ${
                              selectionMode || isSelected
                                ? 'opacity-100'
                                : 'opacity-0 group-hover:opacity-100'
                            } transition-opacity`}
                          />
                          <span className="font-mono text-xs font-semibold text-slate-500">
                            #{task.id}
                          </span>
                        </div>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[11px] font-bold ${priorityTheme.badge}`}
                        >
                          {task.priority}
                        </span>
                      </div>

                      <h3 className="mt-1.5 text-sm font-semibold text-slate-900">
                        {task.title}
                      </h3>

                      {task.description && (
                        <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                          {task.description}
                        </p>
                      )}

                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5">
                        <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                          <Calendar className="h-3 w-3" />
                          {formatCreatedDate(task.created_at)}
                        </span>

                        {task.tags.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {task.tags.map((tag) => (
                              <span
                                key={tag.id}
                                className="rounded bg-white/80 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 ring-1 ring-slate-200/80"
                              >
                                {tag.name}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </article>
                  )
                })
              )}
            </div>
          </section>
        )
      })}
    </div>
  )
}
