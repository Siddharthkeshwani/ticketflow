import type { Priority, Status } from '../types/api'

export const STATUSES: { value: Status; label: string }[] = [
  { value: 'todo', label: 'To Do' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'qa', label: 'QA' },
  { value: 'released', label: 'Released' },
]

export const PRIORITIES: { value: Priority; label: string }[] = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'critical', label: 'Critical' },
]

export const PROJECT_KEY = /^[A-Z][A-Z0-9]{1,5}$/
