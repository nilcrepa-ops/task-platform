export type StageCategory = 'intake' | 'ready' | 'active' | 'waiting' | 'done'

export type PriorityLevel = 'P0' | 'P1' | 'P2' | 'P3'

export interface Stage {
  id: number
  workflow_id: number
  name: string
  color: string
  category: StageCategory
  position: number
  is_terminal: boolean
}

export interface Workflow {
  id: number
  name: string
  description: string | null
  is_default: boolean
  created_at: string
  stages: Stage[]
}

export interface Section {
  id: number
  name: string
  color: string
  position: number
  workflow_id: number | null
  is_archived: boolean
}

export interface Tag {
  id: number
  name: string
}

export interface TaskNote {
  id: number
  task_id: number
  stage_id: number | null
  stage_name_snapshot: string
  content: string
  created_at: string
}

export interface TaskEvent {
  id: number
  task_id: number
  event_type: string
  from_stage_name: string | null
  to_stage_name: string
  created_at: string
}

export interface Task {
  id: number
  title: string
  description: string | null
  section_id: number
  workflow_id: number
  current_stage_id: number
  priority: PriorityLevel
  position: number
  created_at: string
  updated_at: string
  completed_at: string | null
  tags: Tag[]
}

export interface TaskDetail extends Task {
  current_stage: Stage
  section: Section
  notes: TaskNote[]
  events: TaskEvent[]
}

export interface ReportTaskItem {
  id: number
  title: string
  section_name: string
  section_color: string
  stage_name: string
  stage_color: string
  stage_category: StageCategory
  priority: PriorityLevel
  tags: string[]
  created_at: string
  updated_at: string
  completed_at: string | null
  notes_in_range: TaskNote[]
  events_in_range: TaskEvent[]
}

export interface ManagerReportSummary {
  start_date: string
  end_date: string
  section_id: number | null
  total_completed: number
  total_active: number
  total_waiting: number
  total_intake: number
  completed: ReportTaskItem[]
  active: ReportTaskItem[]
  waiting: ReportTaskItem[]
  intake: ReportTaskItem[]
}
