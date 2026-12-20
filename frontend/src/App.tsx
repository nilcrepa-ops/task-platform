import { FileBarChart2, FolderPlus, LayoutGrid, Search, SlidersHorizontal, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'

import { api } from './api'
import { ManagerReport } from './components/ManagerReport'
import { QuickCapture } from './components/QuickCapture'
import { SectionList } from './components/SectionList'
import { TaskDrawer } from './components/TaskDrawer'
import { WorkflowConfigurator } from './components/WorkflowConfigurator'
import type { PriorityLevel, Section, Stage, Task, Workflow } from './types'

export default function App() {
  const [workflows, setWorkflows] = useState<Workflow[]>([])
  const [sections, setSections] = useState<Section[]>([])
  const [tasks, setTasks] = useState<Task[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [priorityFilter, setPriorityFilter] = useState<PriorityLevel | ''>('')
  const [stageFilter, setStageFilter] = useState<number | ''>('')
  const [tagFilter, setTagFilter] = useState('')
  const [newSectionName, setNewSectionName] = useState('')
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null)
  const [activeView, setActiveView] = useState<'board' | 'workflows' | 'reports'>('board')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const loadData = useCallback(async () => {
    try {
      setError(null)
      const [wfData, secData, taskData] = await Promise.all([
        api.listWorkflows(),
        api.listSections(),
        api.listTasks({
          q: searchQuery.trim() || undefined,
          priority: priorityFilter || undefined,
          stage_id: stageFilter === '' ? undefined : stageFilter,
          tag: tagFilter.trim() || undefined,
        }),
      ])
      setWorkflows(wfData)
      setSections(secData)
      setTasks(taskData)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load data')
    } finally {
      setLoading(false)
    }
  }, [searchQuery, priorityFilter, stageFilter, tagFilter])

  useEffect(() => {
    loadData()
  }, [loadData])

  const stagesById = useMemo(() => {
    const map = new Map<number, Stage>()
    for (const wf of workflows) {
      for (const stage of wf.stages) {
        map.set(stage.id, stage)
      }
    }
    return map
  }, [workflows])

  const stagesByWorkflow = useMemo(() => {
    const map = new Map<number, Stage[]>()
    for (const wf of workflows) {
      map.set(wf.id, wf.stages)
    }
    return map
  }, [workflows])

  const allStages = useMemo(() => workflows.flatMap((wf) => wf.stages), [workflows])

  async function handleCreateSection(e: FormEvent) {
    e.preventDefault()
    if (!newSectionName.trim()) return
    await api.createSection({
      name: newSectionName.trim(),
      position: sections.length,
    })
    setNewSectionName('')
    await loadData()
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <div>
            <h1 className="text-lg font-bold tracking-tight text-slate-900">
              Task Platform
            </h1>
            <p className="text-xs text-slate-500">
              Centralized tasks, dynamic workflows &amp; stage-scoped history
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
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
                <LayoutGrid className="h-3.5 w-3.5" />
                Board
              </button>
              <button
                type="button"
                onClick={() => setActiveView('workflows')}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  activeView === 'workflows'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Workflows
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

            {activeView === 'board' && (
              <>
                <div className="relative">
                  <Search className="pointer-events-none absolute top-2.5 left-2.5 h-4 w-4 text-slate-400" />
                  <input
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

                <select
                  value={stageFilter}
                  onChange={(e) =>
                    setStageFilter(e.target.value === '' ? '' : Number(e.target.value))
                  }
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-sm text-slate-700 outline-none focus:border-indigo-500"
                >
                  <option value="">All stages</option>
                  {allStages.map((stage) => (
                    <option key={stage.id} value={stage.id}>
                      {stage.name}
                    </option>
                  ))}
                </select>

                <input
                  type="text"
                  value={tagFilter}
                  onChange={(e) => setTagFilter(e.target.value)}
                  placeholder="Tag..."
                  className="w-28 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-sm text-slate-700 outline-none focus:border-indigo-500 focus:bg-white"
                />

                {(searchQuery || priorityFilter || stageFilter !== '' || tagFilter) && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('')
                      setPriorityFilter('')
                      setStageFilter('')
                      setTagFilter('')
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1.5 text-xs text-slate-600 hover:bg-slate-100"
                    title="Clear filters"
                  >
                    <X className="h-3.5 w-3.5" />
                    Clear
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-6">
        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        {activeView === 'workflows' ? (
          <WorkflowConfigurator
            workflows={workflows}
            sections={sections}
            onChanged={loadData}
          />
        ) : activeView === 'reports' ? (
          <ManagerReport
            sections={sections}
            onSelectTask={(id) => setSelectedTaskId(id)}
          />
        ) : (
          <>
            <QuickCapture
              sections={sections}
              onCreate={async (data) => {
                await api.createTask(data)
                await loadData()
              }}
            />

            {loading ? (
              <p className="py-10 text-center text-sm text-slate-400">Loading tasks...</p>
            ) : (
              <SectionList
                sections={sections}
                tasks={tasks}
                stagesById={stagesById}
                stagesByWorkflow={stagesByWorkflow}
                onSelectTask={(id) => setSelectedTaskId(id)}
                onMoveStage={async (taskId, stageId) => {
                  await api.moveTaskStage(taskId, { stage_id: stageId })
                  await loadData()
                }}
                onReorderTask={async (taskId, newPosition) => {
                  await api.updateTask(taskId, { position: newPosition })
                  await loadData()
                }}
                onRenameSection={async (sectionId, name) => {
                  await api.updateSection(sectionId, { name })
                  await loadData()
                }}
                onArchiveSection={async (sectionId) => {
                  await api.updateSection(sectionId, { is_archived: true })
                  await loadData()
                }}
              />
            )}

            <form onSubmit={handleCreateSection} className="flex items-center gap-2 pt-2">
              <input
                type="text"
                value={newSectionName}
                onChange={(e) => setNewSectionName(e.target.value)}
                placeholder="New section name..."
                className="w-60 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500"
              />
              <button
                type="submit"
                disabled={!newSectionName.trim()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
              >
                <FolderPlus className="h-4 w-4" />
                Add Section
              </button>
            </form>
          </>
        )}

        {selectedTaskId !== null && (
          <TaskDrawer
            taskId={selectedTaskId}
            sections={sections}
            stagesByWorkflow={stagesByWorkflow}
            onClose={() => setSelectedTaskId(null)}
            onChanged={loadData}
          />
        )}
      </main>
    </div>
  )
}
