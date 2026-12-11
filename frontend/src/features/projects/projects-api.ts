import { api, apiPath } from '../../lib/api'
import type { Page, Project, ProjectInput } from '../../types/api'

export const projectsKey = ['projects'] as const
export const projectKey = (id: string) => ['project', id] as const

type ProjectRecord = Omit<Project, 'owner_name' | 'total_count' | 'todo_count' |
  'in_progress_count' | 'qa_count' | 'released_count'>

export function listProjects(q: string, limit: number, offset: number, signal?: AbortSignal) {
  return api<Page<Project>>(apiPath('/projects', { q, limit, offset }), { signal })
}

export function getProject(id: string, signal?: AbortSignal) {
  return api<Project>('/projects/' + id, { signal })
}

export function createProject(input: ProjectInput) {
  return api<ProjectRecord>('/projects', { method: 'POST', body: JSON.stringify(input) })
}

export function editProject(id: string, input: Omit<ProjectInput, 'key'>) {
  return api<ProjectRecord>('/projects/' + id, { method: 'PATCH', body: JSON.stringify(input) })
}

export function deleteProject(id: string, confirm: string) {
  return api<void>(apiPath('/projects/' + id, { confirm }), { method: 'DELETE' })
}
