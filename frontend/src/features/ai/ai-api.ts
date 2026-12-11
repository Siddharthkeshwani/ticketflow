import { api } from '../../lib/api'
import type { Draft, Review, Usage } from '../../types/api'

export function generateDraft(project_id: string, title: string, existing_description: string) {
  return api<Draft>('/ai/draft', { method: 'POST', body: JSON.stringify({ project_id, title, existing_description }) })
}

export function reviewDraft(id: string, decision: Review) {
  return api<{ status: Review }>('/ai/drafts/' + id + '/review', { method: 'POST', body: JSON.stringify({ decision }) })
}

export function getUsage(signal?: AbortSignal) {
  return api<Usage>('/ai/usage', { signal })
}
