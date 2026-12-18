import type { PriorityLevel, Section, Task, TaskDetail, TaskNote, Workflow } from './types'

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

  listSections: () => request<Section[]>('/sections'),
  createSection: (data: { name: string; color?: string; position?: number }) =>
    request<Section>('/sections', { method: 'POST', body: JSON.stringify(data) }),
  updateSection: (id: number, data: Partial<Pick<Section, 'name' | 'color' | 'position' | 'is_archived'>>) =>
    request<Section>(`/sections/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),

  listTasks: (params?: { q?: string; section_id?: number; stage_id?: number; priority?: PriorityLevel }) => {
    const search = new URLSearchParams()
    if (params?.q) search.set('q', params.q)
    if (params?.section_id !== undefined) search.set('section_id', String(params.section_id))
    if (params?.stage_id !== undefined) search.set('stage_id', String(params.stage_id))
    if (params?.priority) search.set('priority', params.priority)
    const qs = search.toString()
    return request<Task[]>(`/tasks${qs ? `?${qs}` : ''}`)
  },

  getTask: (id: number) => request<TaskDetail>(`/tasks/${id}`),

  createTask: (data: {
    title: string
    description?: string
    section_id: number
    priority?: PriorityLevel
    tags?: string[]
  }) => request<TaskDetail>('/tasks', { method: 'POST', body: JSON.stringify(data) }),

  updateTask: (
    id: number,
    data: {
      title?: string
      description?: string | null
      section_id?: number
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
}
