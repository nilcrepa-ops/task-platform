import type {
  ManagerReportSummary,
  PriorityLevel,
  StageCategory,
  Task,
  TaskDetail,
  TaskNote,
  Workflow,
} from './types'

const API_BASE = import.meta.env.VITE_API_URL ?? 'http://127.0.0.1:8000'

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...init?.headers },
    ...init,
  })
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    throw new Error(body.detail ?? `Request failed with status ${response.status}`)
  }
  if (response.status === 204) {
    return undefined as T
  }
  return response.json() as Promise<T>
}

export const api = {
  listWorkflows: () => request<Workflow[]>('/workflows'),

  listTasks: (params?: {
    q?: string
    stage_id?: number
    category?: StageCategory
    priority?: PriorityLevel
    tag?: string
  }) => {
    const search = new URLSearchParams()
    if (params?.q) search.set('q', params.q)
    if (params?.stage_id !== undefined) search.set('stage_id', String(params.stage_id))
    if (params?.category) search.set('category', params.category)
    if (params?.priority) search.set('priority', params.priority)
    if (params?.tag) search.set('tag', params.tag)
    const qs = search.toString()
    return request<Task[]>(`/tasks${qs ? `?${qs}` : ''}`)
  },

  getManagerReport: (params?: { start_date?: string; end_date?: string }) => {
    const search = new URLSearchParams()
    if (params?.start_date) search.set('start_date', params.start_date)
    if (params?.end_date) search.set('end_date', params.end_date)
    const qs = search.toString()
    return request<ManagerReportSummary>(`/reports/summary${qs ? `?${qs}` : ''}`)
  },

  getTask: (id: number) => request<TaskDetail>(`/tasks/${id}`),

  createTask: (data: {
    title: string
    description?: string
    priority?: PriorityLevel
    tags?: string[]
  }) => request<TaskDetail>('/tasks', { method: 'POST', body: JSON.stringify(data) }),

  updateTask: (
    id: number,
    data: {
      title?: string
      description?: string | null
      priority?: PriorityLevel
      position?: number
      tags?: string[]
    },
  ) => request<TaskDetail>(`/tasks/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),

  moveTaskStage: (id: number, data: { stage_id: number; note?: string }) =>
    request<TaskDetail>(`/tasks/${id}/move`, { method: 'POST', body: JSON.stringify(data) }),

  addTaskNote: (id: number, content: string) =>
    request<TaskNote>(`/tasks/${id}/notes`, { method: 'POST', body: JSON.stringify({ content }) }),

  deleteTask: (id: number) => request<void>(`/tasks/${id}`, { method: 'DELETE' }),

  batchDeleteTasks: (data: { task_ids?: number[]; delete_all?: boolean }) =>
    request<{ deleted: number }>('/tasks/batch-delete', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
}
