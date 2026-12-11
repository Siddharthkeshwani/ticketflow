import { api, apiPath } from '../../lib/api'
import type { NewTaskInput, Page, Person, Priority, Status, Subtask, Task, TaskInput } from '../../types/api'

export const tasksKey = (projectId: string) => ['tasks', projectId] as const
export const TASK_SORTS = ['created_at', 'updated_at', 'due_date', 'priority', 'number'] as const

export type TaskFilters = {
  status: Status; q: string; priority?: Priority; assignee_id?: string
  sort: typeof TASK_SORTS[number]; order: 'asc' | 'desc'; limit: number; offset: number
}

export function listTasks(projectId: string, filters: TaskFilters, signal?: AbortSignal) {
  return api<Page<Task>>(apiPath('/projects/' + projectId + '/tasks', filters), { signal })
}

export function listUsers(q: string, signal?: AbortSignal) {
  return api<Page<Person>>(apiPath('/users', { q, limit: 100 }), { signal })
}

export function createTask(projectId: string, input: NewTaskInput) {
  return api<Task>('/projects/' + projectId + '/tasks', { method: 'POST', body: JSON.stringify(input) })
}

export function editTask(id: string, input: TaskInput) {
  return api<Task>('/tasks/' + id, { method: 'PATCH', body: JSON.stringify(input) })
}

export function moveTask(id: string, status: Status) {
  return api<Task>('/tasks/' + id + '/status', { method: 'PATCH', body: JSON.stringify({ status }) })
}

export function deleteTask(id: string) {
  return api<void>('/tasks/' + id, { method: 'DELETE' })
}

export function addSubtask(id: string, title: string) {
  return api<Subtask>('/tasks/' + id + '/subtasks', { method: 'POST', body: JSON.stringify({ title }) })
}

export function toggleSubtask(id: string, is_done: boolean) {
  return api<Subtask>('/subtasks/' + id, { method: 'PATCH', body: JSON.stringify({ is_done }) })
}

export function deleteSubtask(id: string) {
  return api<void>('/subtasks/' + id, { method: 'DELETE' })
}
