import { CheckSquare, FileBarChart2, Kanban, Keyboard, Search, Trash2, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { api } from './api'
import { ConfirmModal } from './components/ConfirmModal'
import { KanbanBoard } from './components/KanbanBoard'
import { ManagerReport } from './components/ManagerReport'
import { QuickCapture } from './components/QuickCapture'
import { TaskDrawer } from './components/TaskDrawer'
import type { PriorityLevel, Stage, Task, Workflow } from './types'

const SHORTCUTS_LIST = [
  { key: 'n', description: 'Focus new task title' },
  { key: '/', description: 'Focus search input' },
  { key: 's', description: 'Toggle card selection mode' },
  { key: '1 / 2', description: 'Switch between Board and Reports' },
  { key: 'Enter', description: 'Save note (Shift+Enter for newline)' },
  { key: 'Esc', description: 'Close modal, drawer, or clear selection' },
  { key: '?', description: 'Toggle this shortcuts list' },
]

export default function App() {
  const [workflows, setWorkflows] = useState<Workflow[]>([])
  const [tasks, setTasks] = useState<Task[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [priorityFilter, setPriorityFilter] = useState<PriorityLevel | ''>('')
  const [tagFilter, setTagFilter] = useState('')
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null)
  const [activeView, setActiveView] = useState<'board' | 'reports'>('board')
  const [selectionMode, setSelectionMode] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set())
  const [confirmDelete, setConfirmDelete] = useState<'selected' | 'all' | null>(null)
  const [showShortcuts, setShowShortcuts] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const searchInputRef = useRef<HTMLInputElement>(null)
  const quickTitleRef = useRef<HTMLInputElement>(null)

  const loadData = useCallback(async () => {
    try {
      setError(null)
      const [wfData, taskData] = await Promise.all([
        api.listWorkflows(),
        api.listTasks({
          q: searchQuery.trim() || undefined,
          priority: priorityFilter || undefined,
          tag: tagFilter.trim() || undefined,
        }),
      ])
      setWorkflows(wfData)
      setTasks(taskData)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load data')
    } finally {
      setLoading(false)
    }
  }, [searchQuery, priorityFilter, tagFilter])

  useEffect(() => {
    loadData()
  }, [loadData])

  useEffect(() => {
    function isTypingTarget(target: EventTarget | null): boolean {
      if (!(target instanceof HTMLElement)) return false
      const tag = target.tagName
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        if (confirmDelete !== null) {
          setConfirmDelete(null)
          return
        }
        if (showShortcuts) {
          setShowShortcuts(false)
          return
        }
        if (selectedTaskId !== null) {
          return
        }
        if (selectionMode || selectedIds.size > 0) {
          setSelectionMode(false)
          setSelectedIds(new Set())
        }
        return
      }

      if (e.metaKey || e.ctrlKey || e.altKey || isTypingTarget(e.target)) {
        return
      }

      if (e.key === '1') {
        setActiveView('board')
      } else if (e.key === '2') {
        setActiveView('reports')
      } else if (e.key === '?') {
        e.preventDefault()
        setShowShortcuts((prev) => !prev)
      } else if (activeView === 'board') {
        if (e.key === '/') {
          e.preventDefault()
          searchInputRef.current?.focus()
        } else if (e.key === 'n') {
          e.preventDefault()
          quickTitleRef.current?.focus()
        } else if (e.key === 's') {
          e.preventDefault()
          setSelectionMode((prev) => {
            if (prev) setSelectedIds(new Set())
            return !prev
          })
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [activeView, confirmDelete, selectedIds.size, selectedTaskId, selectionMode, showShortcuts])

  const defaultStages = useMemo(() => {
    const defaultWf = workflows.find((wf) => wf.is_default) ?? workflows[0]
    return defaultWf?.stages ?? []
  }, [workflows])

  const stagesByWorkflow = useMemo(() => {
    const map = new Map<number, Stage[]>()
    for (const wf of workflows) {
      map.set(wf.id, wf.stages)
    }
    return map
  }, [workflows])

  function toggleSelect(taskId: number) {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(taskId)) {
        next.delete(taskId)
      } else {
        next.add(taskId)
      }
      return next
    })
  }

  async function executeBatchDelete() {
    if (confirmDelete === 'selected') {
      await api.batchDeleteTasks({ task_ids: Array.from(selectedIds) })
    } else if (confirmDelete === 'all') {
      await api.batchDeleteTasks({ delete_all: true })
    }
    setConfirmDelete(null)
    setSelectionMode(false)
    setSelectedIds(new Set())
    await loadData()
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5">
          <div className="flex items-center gap-4">
            <h1 className="text-lg font-bold tracking-tight text-slate-900">
              Task Platform
            </h1>

            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5">
              <button
                type="button"
                onClick={() => setActiveView('board')}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  activeView === 'board'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Kanban className="h-3.5 w-3.5" />
                Board
              </button>
              <button
                type="button"
                onClick={() => setActiveView('reports')}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  activeView === 'reports'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <FileBarChart2 className="h-3.5 w-3.5" />
                Reports
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeView === 'board' && (
              <>
                <div className="relative">
                  <Search className="pointer-events-none absolute top-2.5 left-2.5 h-4 w-4 text-slate-400" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search title, #id, notes, tags..."
                    className="w-56 rounded-lg border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-8 text-sm outline-none focus:border-indigo-500 focus:bg-white"
                  />
                </div>

                <select
                  value={priorityFilter}
                  onChange={(e) => setPriorityFilter(e.target.value as PriorityLevel | '')}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-sm text-slate-700 outline-none focus:border-indigo-500"
                >
                  <option value="">All priorities</option>
                  <option value="P0">P0</option>
                  <option value="P1">P1</option>
                  <option value="P2">P2</option>
                  <option value="P3">P3</option>
                </select>

                <input
                  type="text"
                  value={tagFilter}
                  onChange={(e) => setTagFilter(e.target.value)}
                  placeholder="Tag..."
                  className="w-28 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-sm text-slate-700 outline-none focus:border-indigo-500 focus:bg-white"
                />

                {(searchQuery || priorityFilter || tagFilter) && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('')
                      setPriorityFilter('')
                      setTagFilter('')
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1.5 text-xs text-slate-600 hover:bg-slate-100"
                    title="Clear filters"
                  >
                    <X className="h-3.5 w-3.5" />
                    Clear
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setSelectionMode((prev) => {
                      if (prev) setSelectedIds(new Set())
                      return !prev
                    })
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                    selectionMode || selectedIds.size > 0
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <CheckSquare className="h-3.5 w-3.5" />
                  Select
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setShowShortcuts((prev) => !prev)}
              className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 hover:bg-slate-50 hover:text-slate-700"
              title="Keyboard shortcuts (?)"
              aria-label="Keyboard shortcuts"
            >
              <Keyboard className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6">
        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        {activeView === 'reports' ? (
          <ManagerReport onSelectTask={(id) => setSelectedTaskId(id)} />
        ) : (
          <>
            <QuickCapture
              titleInputRef={quickTitleRef}
              onCreate={async (data) => {
                await api.createTask(data)
                await loadData()
              }}
            />

            {(selectionMode || selectedIds.size > 0) && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50/70 px-4 py-2.5">
                <div className="flex items-center gap-3 text-sm">
                  <span className="font-semibold text-indigo-950">
                    {selectedIds.size} selected
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedIds(new Set(tasks.map((t) => t.id)))}
                    className="text-xs font-medium text-indigo-700 hover:underline"
                  >
                    Select all ({tasks.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectionMode(false)
                      setSelectedIds(new Set())
                    }}
                    className="text-xs font-medium text-slate-600 hover:underline"
                  >
                    Cancel
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={selectedIds.size === 0}
                    onClick={() => setConfirmDelete('selected')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-700 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete Selected ({selectedIds.size})
                  </button>
                  <button
                    type="button"
                    disabled={tasks.length === 0}
                    onClick={() => setConfirmDelete('all')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                  >
                    Delete All
                  </button>
                </div>
              </div>
            )}

            {loading ? (
              <p className="py-10 text-center text-sm text-slate-400">Loading tasks...</p>
            ) : (
              <KanbanBoard
                stages={defaultStages}
                tasks={tasks}
                selectedIds={selectedIds}
                selectionMode={selectionMode}
                onToggleSelect={toggleSelect}
                onSelectTask={(id) => setSelectedTaskId(id)}
                onMoveStage={async (taskId, stageId) => {
                  await api.moveTaskStage(taskId, { stage_id: stageId })
                  await loadData()
                }}
              />
            )}
          </>
        )}

        {selectedTaskId !== null && (
          <TaskDrawer
            taskId={selectedTaskId}
            stagesByWorkflow={stagesByWorkflow}
            onClose={() => setSelectedTaskId(null)}
            onChanged={loadData}
          />
        )}

        {confirmDelete !== null && (
          <ConfirmModal
            title={
              confirmDelete === 'all'
                ? 'Delete all tasks?'
                : `Delete ${selectedIds.size} selected ${selectedIds.size === 1 ? 'task' : 'tasks'}?`
            }
            message={
              confirmDelete === 'all'
                ? 'This will permanently remove every task, note, and status history from the board. This action cannot be undone.'
                : 'This will permanently remove the selected tasks along with their notes and history. This action cannot be undone.'
            }
            confirmLabel={confirmDelete === 'all' ? 'Delete All' : 'Delete Selected'}
            onConfirm={executeBatchDelete}
            onCancel={() => setConfirmDelete(null)}
          />
        )}

        {showShortcuts && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]">
            <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="text-sm font-semibold text-slate-900">Keyboard Shortcuts</h2>
                <button
                  type="button"
                  onClick={() => setShowShortcuts(false)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <ul className="mt-3 space-y-2 text-sm">
                {SHORTCUTS_LIST.map((item) => (
                  <li key={item.key} className="flex items-center justify-between gap-3">
                    <span className="text-slate-600">{item.description}</span>
                    <kbd className="rounded border border-slate-200 bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-800">
                      {item.key}
                    </kbd>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
