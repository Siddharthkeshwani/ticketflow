export type Status = 'todo' | 'in_progress' | 'qa' | 'released'
export type Priority = 'low' | 'medium' | 'high' | 'critical'
export type PersonName = { id: string; full_name: string }
export type Person = PersonName & { email: string }
export type Profile = Person & { role: 'admin' | 'member' }
export type Page<T> = { items: T[]; total: number; limit: number; offset: number; has_more: boolean }

export type ProjectInput = { key: string; name: string; description: string }
export type Project = ProjectInput & {
  id: string
  owner_id: string | null
  owner_name: string | null
  total_count: number
  todo_count: number
  in_progress_count: number
  qa_count: number
  released_count: number
}

export type Subtask = { id: string; task_id: string; title: string; is_done: boolean; position: number }

export type TaskInput = {
  title: string
  description: string
  priority: Priority
  assignee_id: string | null
  due_date: string | null
}
export type NewTaskInput = TaskInput & { status: Status; subtasks: string[]; ai_draft_id?: string }
export type Task = TaskInput & {
  id: string
  project_id: string
  number: number
  key: string
  status: Status
  reporter_id: string | null
  reporter: PersonName | null
  assignee: PersonName | null
  created_at: string
  updated_at: string
  ai_generated: boolean
  ai_draft_id: string | null
  subtasks: Subtask[]
}

export type Draft = {
  draft_id: string
  status: 'pending_review'
  model_used: string | null
  fallback_used: boolean
  description: string
  subtasks: string[]
  suggested_priority: Priority
  needs_clarification: boolean
  clarifying_questions: string[]
  warnings: { code: string; message: string }[]
  strict_review: boolean
}
export type Review = 'accepted' | 'edited' | 'rejected'
export type Usage = { used_last_minute: number; used_today: number; limit_minute: number; limit_day: number }
