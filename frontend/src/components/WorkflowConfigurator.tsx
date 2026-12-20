import { ArrowDown, ArrowUp, Check, Plus, Star, Trash2, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'

import { api, type StageInput } from '../api'
import type { Section, Stage, StageCategory, Workflow } from '../types'

const CATEGORY_OPTIONS: { value: StageCategory; label: string }[] = [
  { value: 'intake', label: 'Intake (Received)' },
  { value: 'ready', label: 'Ready (Triaged)' },
  { value: 'active', label: 'Active (In Progress)' },
  { value: 'waiting', label: 'Waiting (Blocked)' },
  { value: 'done', label: 'Done (Completed)' },
]

const DEFAULT_STAGE_DRAFTS: StageInput[] = [
  { name: 'Received', color: '#64748b', category: 'intake', position: 0, is_terminal: false },
  { name: 'In Progress', color: '#6366f1', category: 'active', position: 1, is_terminal: false },
  { name: 'Done', color: '#10b981', category: 'done', position: 2, is_terminal: true },
]

interface WorkflowConfiguratorProps {
  workflows: Workflow[]
  sections: Section[]
  onChanged: () => Promise<void>
}

export function WorkflowConfigurator({
  workflows,
  sections,
  onChanged,
}: WorkflowConfiguratorProps) {
  const [selectedId, setSelectedId] = useState<number | null>(workflows[0]?.id ?? null)
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const selectedWorkflow = workflows.find((w) => w.id === selectedId) ?? workflows[0] ?? null

  return (
    <div className="space-y-6">
      {error && (
        <div className="flex items-center justify-between rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="rounded p-1 hover:bg-rose-100"
            aria-label="Dismiss error"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        <aside className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Workflows</h2>
            <button
              type="button"
              onClick={() => {
                setError(null)
                setCreating((prev) => !prev)
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
            >
              <Plus className="h-3.5 w-3.5" />
              New
            </button>
          </div>

          <div className="space-y-2">
            {workflows.map((wf) => {
              const isSelected = selectedWorkflow?.id === wf.id && !creating
              return (
                <button
                  key={wf.id}
                  type="button"
                  onClick={() => {
                    setCreating(false)
                    setSelectedId(wf.id)
                  }}
                  className={`w-full rounded-xl border p-3 text-left transition ${
                    isSelected
                      ? 'border-indigo-500 bg-indigo-50/50 shadow-sm'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold text-slate-900">{wf.name}</span>
                    {wf.is_default && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                        <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                        Default
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {wf.stages.length} {wf.stages.length === 1 ? 'stage' : 'stages'}
                  </p>
                </button>
              )
            })}
          </div>
        </aside>

        <div className="space-y-6">
          {creating ? (
            <CreateWorkflowCard
              onCancel={() => setCreating(false)}
              onError={setError}
              onCreated={async (wf) => {
                setCreating(false)
                setSelectedId(wf.id)
                await onChanged()
              }}
            />
          ) : selectedWorkflow ? (
            <WorkflowEditor
              key={`${selectedWorkflow.id}-${selectedWorkflow.name}-${selectedWorkflow.description ?? ''}`}
              workflow={selectedWorkflow}
              onError={setError}
              onChanged={onChanged}
            />
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              No workflows found. Create one to get started.
            </div>
          )}

          <SectionWorkflowsCard
            sections={sections}
            workflows={workflows}
            onError={setError}
            onChanged={onChanged}
          />
        </div>
      </div>
    </div>
  )
}

function CreateWorkflowCard({
  onCancel,
  onError,
  onCreated,
}: {
  onCancel: () => void
  onError: (msg: string | null) => void
  onCreated: (workflow: Workflow) => Promise<void>
}) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [isDefault, setIsDefault] = useState(false)
  const [stages, setStages] = useState<StageInput[]>(DEFAULT_STAGE_DRAFTS)
  const [saving, setSaving] = useState(false)

  function updateDraft(index: number, patch: Partial<StageInput>) {
    setStages((prev) => prev.map((s, i) => (i === index ? { ...s, ...patch } : s)))
  }

  function addDraftStage() {
    setStages((prev) => [
      ...prev,
      {
        name: '',
        color: '#64748b',
        category: 'active',
        position: prev.length,
        is_terminal: false,
      },
    ])
  }

  function removeDraftStage(index: number) {
    if (stages.length <= 1) return
    setStages((prev) => prev.filter((_, i) => i !== index))
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim() || stages.some((s) => !s.name.trim())) {
      onError('Workflow name and all stage names are required.')
      return
    }
    setSaving(true)
    onError(null)
    try {
      const created = await api.createWorkflow({
        name: name.trim(),
        description: description.trim() || null,
        is_default: isDefault,
        stages: stages.map((s, idx) => ({
          ...s,
          name: s.name.trim(),
          position: idx,
        })),
      })
      await onCreated(created)
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to create workflow')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <h3 className="text-base font-semibold text-slate-900">Create New Workflow</h3>
        <button
          type="button"
          onClick={onCancel}
          className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">Workflow Name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Engineering Sprint"
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            required
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">Description</label>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Optional summary..."
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500"
          />
        </div>
      </div>

      <label className="inline-flex items-center gap-2 text-sm text-slate-700">
        <input
          type="checkbox"
          checked={isDefault}
          onChange={(e) => setIsDefault(e.target.checked)}
          className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
        />
        Set as default workflow for new tasks
      </label>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Initial Stages
          </span>
          <button
            type="button"
            onClick={addDraftStage}
            className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Stage
          </button>
        </div>

        <div className="space-y-2">
          {stages.map((stage, idx) => (
            <div
              key={idx}
              className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5"
            >
              <input
                type="color"
                value={stage.color ?? '#64748b'}
                onChange={(e) => updateDraft(idx, { color: e.target.value })}
                className="h-8 w-8 cursor-pointer rounded border border-slate-200 bg-white p-0.5"
                title="Stage color"
              />
              <input
                type="text"
                value={stage.name}
                onChange={(e) => updateDraft(idx, { name: e.target.value })}
                placeholder={`Stage ${idx + 1} name`}
                className="min-w-36 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm outline-none focus:border-indigo-500"
                required
              />
              <select
                value={stage.category}
                onChange={(e) => {
                  const category = e.target.value as StageCategory
                  updateDraft(idx, { category, is_terminal: category === 'done' })
                }}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-700 outline-none focus:border-indigo-500"
              >
                {CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <label className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                <input
                  type="checkbox"
                  checked={Boolean(stage.is_terminal)}
                  onChange={(e) => updateDraft(idx, { is_terminal: e.target.checked })}
                  className="rounded border-slate-300 text-indigo-600"
                />
                Terminal
              </label>
              <button
                type="button"
                onClick={() => removeDraftStage(idx)}
                disabled={stages.length <= 1}
                className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30"
                title="Remove stage"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {saving ? 'Creating...' : 'Create Workflow'}
        </button>
      </div>
    </form>
  )
}

function WorkflowEditor({
  workflow,
  onError,
  onChanged,
}: {
  workflow: Workflow
  onError: (msg: string | null) => void
  onChanged: () => Promise<void>
}) {
  const [name, setName] = useState(workflow.name)
  const [description, setDescription] = useState(workflow.description ?? '')
  const [savingMeta, setSavingMeta] = useState(false)

  const [newStageName, setNewStageName] = useState('')
  const [newStageColor, setNewStageColor] = useState('#6366f1')
  const [newStageCategory, setNewStageCategory] = useState<StageCategory>('active')
  const [newStageTerminal, setNewStageTerminal] = useState(false)
  const [addingStage, setAddingStage] = useState(false)

  const sortedStages = [...workflow.stages].sort(
    (a, b) => a.position - b.position || a.id - b.id,
  )

  async function saveMetadata(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    setSavingMeta(true)
    onError(null)
    try {
      await api.updateWorkflow(workflow.id, {
        name: name.trim(),
        description: description.trim() || null,
      })
      await onChanged()
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to update workflow')
    } finally {
      setSavingMeta(false)
    }
  }

  async function makeDefault() {
    onError(null)
    try {
      await api.updateWorkflow(workflow.id, { is_default: true })
      await onChanged()
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to set default workflow')
    }
  }

  async function moveStage(index: number, direction: -1 | 1) {
    const targetIndex = index + direction
    if (targetIndex < 0 || targetIndex >= sortedStages.length) return
    const current = sortedStages[index]
    const neighbor = sortedStages[targetIndex]

    onError(null)
    try {
      await Promise.all([
        api.updateStage(current.id, { position: targetIndex }),
        api.updateStage(neighbor.id, { position: index }),
      ])
      await onChanged()
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to reorder stages')
    }
  }

  async function handleAddStage(e: FormEvent) {
    e.preventDefault()
    if (!newStageName.trim()) return
    setAddingStage(true)
    onError(null)
    try {
      await api.addStage(workflow.id, {
        name: newStageName.trim(),
        color: newStageColor,
        category: newStageCategory,
        position: sortedStages.length,
        is_terminal: newStageTerminal,
      })
      setNewStageName('')
      await onChanged()
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to add stage')
    } finally {
      setAddingStage(false)
    }
  }

  return (
    <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <form onSubmit={saveMetadata} className="space-y-3 border-b border-slate-100 pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-slate-900">Workflow Settings</h3>
          {!workflow.is_default && (
            <button
              type="button"
              onClick={makeDefault}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-100"
            >
              <Star className="h-3.5 w-3.5" />
              Set as Default
            </button>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500"
              required
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Description</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional description..."
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingMeta || !name.trim()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            <Check className="h-3.5 w-3.5" />
            {savingMeta ? 'Saving...' : 'Save Details'}
          </button>
        </div>
      </form>

      <div className="space-y-3">
        <div>
          <h4 className="text-sm font-semibold text-slate-900">Stages Pipeline</h4>
          <p className="text-xs text-slate-500">
            Tasks move through these stages in order. Categories keep reporting consistent even if
            you rename stages.
          </p>
        </div>

        <div className="space-y-2">
          {sortedStages.map((stage, idx) => (
            <StageRow
              key={`${stage.id}-${stage.name}`}
              stage={stage}
              isFirst={idx === 0}
              isLast={idx === sortedStages.length - 1}
              canDelete={sortedStages.length > 1}
              onMoveUp={() => moveStage(idx, -1)}
              onMoveDown={() => moveStage(idx, 1)}
              onError={onError}
              onChanged={onChanged}
            />
          ))}
        </div>

        <form
          onSubmit={handleAddStage}
          className="flex flex-wrap items-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50/70 p-2.5"
        >
          <input
            type="color"
            value={newStageColor}
            onChange={(e) => setNewStageColor(e.target.value)}
            className="h-8 w-8 cursor-pointer rounded border border-slate-200 bg-white p-0.5"
            title="New stage color"
          />
          <input
            type="text"
            value={newStageName}
            onChange={(e) => setNewStageName(e.target.value)}
            placeholder="New stage name..."
            className="min-w-36 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm outline-none focus:border-indigo-500"
          />
          <select
            value={newStageCategory}
            onChange={(e) => {
              const cat = e.target.value as StageCategory
              setNewStageCategory(cat)
              setNewStageTerminal(cat === 'done')
            }}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-700 outline-none focus:border-indigo-500"
          >
            {CATEGORY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <label className="inline-flex items-center gap-1.5 text-xs text-slate-600">
            <input
              type="checkbox"
              checked={newStageTerminal}
              onChange={(e) => setNewStageTerminal(e.target.checked)}
              className="rounded border-slate-300 text-indigo-600"
            />
            Terminal
          </label>
          <button
            type="submit"
            disabled={addingStage || !newStageName.trim()}
            className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Stage
          </button>
        </form>
      </div>
    </div>
  )
}

function StageRow({
  stage,
  isFirst,
  isLast,
  canDelete,
  onMoveUp,
  onMoveDown,
  onError,
  onChanged,
}: {
  stage: Stage
  isFirst: boolean
  isLast: boolean
  canDelete: boolean
  onMoveUp: () => Promise<void>
  onMoveDown: () => Promise<void>
  onError: (msg: string | null) => void
  onChanged: () => Promise<void>
}) {
  const [name, setName] = useState(stage.name)

  async function patchStage(patch: Partial<StageInput>) {
    onError(null)
    try {
      await api.updateStage(stage.id, patch)
      await onChanged()
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to update stage')
    }
  }

  async function handleDelete() {
    onError(null)
    try {
      await api.deleteStage(stage.id)
      await onChanged()
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to delete stage')
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-white p-2.5">
      <div className="flex items-center gap-0.5">
        <button
          type="button"
          onClick={onMoveUp}
          disabled={isFirst}
          className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
          title="Move up"
        >
          <ArrowUp className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={onMoveDown}
          disabled={isLast}
          className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
          title="Move down"
        >
          <ArrowDown className="h-3.5 w-3.5" />
        </button>
      </div>

      <input
        type="color"
        value={stage.color}
        onChange={(e) => patchStage({ color: e.target.value })}
        className="h-8 w-8 cursor-pointer rounded border border-slate-200 bg-white p-0.5"
        title="Stage color"
      />

      <input
        type="text"
        value={name}
        onChange={(e) => setName(e.target.value)}
        onBlur={() => {
          if (name.trim() && name.trim() !== stage.name) {
            patchStage({ name: name.trim() })
          } else {
            setName(stage.name)
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.currentTarget.blur()
          }
        }}
        className="min-w-36 flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm outline-none focus:border-indigo-500"
      />

      <select
        value={stage.category}
        onChange={(e) => patchStage({ category: e.target.value as StageCategory })}
        className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-sm text-slate-700 outline-none focus:border-indigo-500"
      >
        {CATEGORY_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>

      <label className="inline-flex items-center gap-1.5 text-xs text-slate-600">
        <input
          type="checkbox"
          checked={stage.is_terminal}
          onChange={(e) => patchStage({ is_terminal: e.target.checked })}
          className="rounded border-slate-300 text-indigo-600"
        />
        Terminal
      </label>

      <button
        type="button"
        onClick={handleDelete}
        disabled={!canDelete}
        className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30"
        title={canDelete ? 'Delete stage' : 'Workflow must have at least one stage'}
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  )
}

function SectionWorkflowsCard({
  sections,
  workflows,
  onError,
  onChanged,
}: {
  sections: Section[]
  workflows: Workflow[]
  onError: (msg: string | null) => void
  onChanged: () => Promise<void>
}) {
  async function handleSectionWorkflowChange(sectionId: number, value: string) {
    onError(null)
    try {
      await api.updateSection(sectionId, {
        workflow_id: value === '' ? null : Number(value),
      })
      await onChanged()
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to update section workflow')
    }
  }

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div>
        <h3 className="text-sm font-semibold text-slate-900">Section Workflows</h3>
        <p className="text-xs text-slate-500">
          Choose which workflow new tasks in each section will use.
        </p>
      </div>

      <div className="divide-y divide-slate-100">
        {sections.map((section) => (
          <div key={section.id} className="flex items-center justify-between gap-3 py-2.5">
            <div className="flex items-center gap-2">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: section.color }}
              />
              <span className="text-sm font-medium text-slate-800">{section.name}</span>
            </div>
            <select
              value={section.workflow_id ?? ''}
              onChange={(e) => handleSectionWorkflowChange(section.id, e.target.value)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-sm text-slate-700 outline-none focus:border-indigo-500"
            >
              <option value="">Use default workflow</option>
              {workflows.map((wf) => (
                <option key={wf.id} value={wf.id}>
                  {wf.name}
                  {wf.is_default ? ' (Default)' : ''}
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>
    </div>
  )
}
