import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Search } from 'lucide-react'
import { Input } from '../../components/ui/Input'
import { Select } from '../../components/ui/Select'
import { useAuth } from '../../hooks/use-auth'
import { useDebounce } from '../../hooks/use-debounce'
import { PRIORITIES } from '../../lib/constants'
import type { PersonName } from '../../types/api'
import { listUsers } from './tasks-api'
import type { TaskFilters as Filters } from './tasks-api'

export function AssigneePicker({ value, onChange, selected, all }: {
  value: string; onChange: (value: string) => void; selected?: PersonName | null; all?: boolean
}) {
  const { session } = useAuth()
  const [input, setInput] = useState('')
  const search = useDebounce(input)
  const users = useQuery({ queryKey: ['users', search], enabled: !!session,
    queryFn: ({ signal }) => listUsers(search, signal) })
  const choices = users.data?.items ?? []
  const current = choices.find(person => person.id === value) ?? selected
  return <div className="assignee-picker">
    {!all && <Input aria-label="Search for an assignee" type="search" placeholder="Find a person"
      value={input} onChange={event => setInput(event.target.value)} maxLength={200} />}
    <Select aria-label={all ? 'Filter by assignee' : 'Assignee'} value={value}
      onChange={event => onChange(event.target.value)}>
      <option value="">{all ? 'All assignees' : 'Unassigned'}</option>
      {value && !choices.some(person => person.id === value) &&
        <option value={value}>{current?.full_name ?? 'Selected assignee'}</option>}
      {choices.map(person => <option key={person.id} value={person.id}>{person.full_name}</option>)}
    </Select>
    {users.isError && <button type="button" className="text-button" onClick={() => void users.refetch()}>Retry loading people</button>}
    {!all && users.isPending && <small role="status">Loading people…</small>}
    {!all && users.data && !choices.length && <small>No matching people.</small>}
  </div>
}

const SORT_OPTIONS = [
  ['created_at:desc', 'Newest first'], ['created_at:asc', 'Oldest first'],
  ['updated_at:desc', 'Recently updated'], ['due_date:asc', 'Due date'],
  ['priority:desc', 'Highest priority'], ['number:asc', 'Task number'],
]

export function TaskFilters({ filters, search, onSearch, onFilter }: {
  filters: Filters; search: string; onSearch: (q: string) => void
  onFilter: (fields: Record<string, string>) => void
}) {
  return <div className="task-filters">
    <label className="search-field"><Search size={18} aria-hidden /><Input aria-label="Search task titles"
      type="search" placeholder="Search task titles" maxLength={200} value={search}
      onChange={event => onSearch(event.target.value)} /></label>
    <Select aria-label="Filter by priority" value={filters.priority ?? ''}
      onChange={event => onFilter({ priority: event.target.value })}>
      <option value="">All priorities</option>
      {PRIORITIES.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
    </Select>
    <AssigneePicker all value={filters.assignee_id ?? ''} onChange={assignee_id => onFilter({ assignee_id })} />
    <Select aria-label="Sort tasks" value={filters.sort + ':' + filters.order} onChange={event => {
      const [sort, order] = event.target.value.split(':')
      onFilter({ sort, order })
    }}>{SORT_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select>
  </div>
}
