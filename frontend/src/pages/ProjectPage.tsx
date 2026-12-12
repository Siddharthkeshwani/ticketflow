import { useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { ArrowLeft, ChevronsDownUp, ChevronsUpDown, Plus } from 'lucide-react'
import { Link, useOutletContext, useParams, useSearchParams } from 'react-router-dom'
import { StatusTabs } from '../components/StatusTabs'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { EmptyState } from '../components/ui/EmptyState'
import { ErrorState } from '../components/ui/ErrorState'
import { Pagination } from '../components/ui/Pagination'
import { Skeleton } from '../components/ui/Skeleton'
import { getProject, projectKey } from '../features/projects/projects-api'
import { DeleteTaskDialog } from '../features/tasks/DeleteTaskDialog'
import { NewTaskModal } from '../features/tasks/NewTaskModal'
import { TaskFilters } from '../features/tasks/TaskFilters'
import { TaskList } from '../features/tasks/TaskList'
import { listTasks, TASK_SORTS, tasksKey } from '../features/tasks/tasks-api'
import type { TaskFilters as Filters } from '../features/tasks/tasks-api'
import { useAuth } from '../hooks/use-auth'
import { useUrlSearch } from '../hooks/use-debounce'
import { ApiError } from '../lib/api'
import { PRIORITIES, STATUSES } from '../lib/constants'
import { pageNumber } from '../lib/format'
import type { Profile, Task } from '../types/api'
import NotFoundPage from './NotFoundPage'

const LIMIT = 5
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

export default function ProjectPage() {
  const { projectId } = useParams()
  if (!projectId || !UUID.test(projectId)) return <NotFoundPage />
  return <ProjectWorkspace key={projectId} projectId={projectId} />
}

function ProjectWorkspace({ projectId }: { projectId: string }) {
  const profile = useOutletContext<Profile>()
  const { session } = useAuth()
  const [params, setParams] = useSearchParams()
  const page = pageNumber(params.get('page'))
  const q = (params.get('q') ?? '').slice(0, 200)
  const assignee = params.get('assignee_id') ?? ''
  const filters: Filters = {
    status: STATUSES.find(item => item.value === params.get('status'))?.value ?? 'todo',
    q,
    priority: PRIORITIES.find(item => item.value === params.get('priority'))?.value,
    assignee_id: UUID.test(assignee) ? assignee : undefined,
    sort: TASK_SORTS.find(value => value === params.get('sort')) ?? 'created_at',
    order: params.get('order') === 'asc' ? 'asc' : 'desc',
    limit: LIMIT,
    offset: (page - 1) * LIMIT,
  }

  function update(fields: Record<string, string>, replace = false) {
    setParams(previous => {
      const next = new URLSearchParams(previous)
      if (!('page' in fields)) next.delete('page')
      for (const [field, value] of Object.entries(fields)) {
        if (value) next.set(field, value)
        else next.delete(field)
      }
      return next
    }, { replace })
  }

  const [search, setSearch] = useUrlSearch(q, value => update({ q: value }, true))
  const [expanded, setExpanded] = useState(new Set<string>())
  const [create, setCreate] = useState(false)
  const [edit, setEdit] = useState<Task | null>(null)
  const [remove, setRemove] = useState<Task | null>(null)

  const project = useQuery({ queryKey: projectKey(projectId), enabled: !!session,
    queryFn: ({ signal }) => getProject(projectId, signal) })
  const tasks = useQuery({
    queryKey: [...tasksKey(projectId), filters], enabled: !!session && !!project.data,
    queryFn: ({ signal }) => listTasks(projectId, filters, signal), placeholderData: keepPreviousData,
  })

  if (project.isPending) return <Skeleton kind="row" />
  if (project.isError) {
    if (project.error instanceof ApiError && project.error.status === 404) return <NotFoundPage />
    return <ErrorState message="Could not load the project." retry={() => void project.refetch()} />
  }
  if (!project.data) return null
  const data = project.data
  const visible = tasks.data?.items ?? []
  const changingStatus = tasks.isPlaceholderData && visible.some(task => task.status !== filters.status)
  const showSkeleton = tasks.isPending || changingStatus

  function toggle(id: string) {
    setExpanded(previous => {
      const next = new Set(previous)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  return <>
    <Link className="back-link" to="/"><ArrowLeft size={17} /> Projects</Link>
    <div className="page-heading">
      <div><div className="project-title"><h1>{data.name}</h1><Badge>{data.key}</Badge></div>
        {data.description && <p className="muted">{data.description}</p>}</div>
      <Button onClick={() => setCreate(true)}><Plus size={18} /> New task</Button>
    </div>
    <StatusTabs project={data} active={filters.status} onChange={status => update({ status })} />
    <div className="board-tools"><TaskFilters filters={filters} search={search} onSearch={setSearch} onFilter={update} />
      <div className="actions">
        <Button variant="ghost" disabled={showSkeleton || !visible.length}
          onClick={() => setExpanded(new Set(visible.map(task => task.id)))}><ChevronsUpDown size={17} /> Expand all</Button>
        <Button variant="ghost" disabled={!expanded.size} onClick={() => setExpanded(new Set())}>
          <ChevronsDownUp size={17} /> Collapse all
        </Button>
      </div>
    </div>
    {showSkeleton && <Skeleton count={LIMIT} />}
    {tasks.isError && <ErrorState message="Could not load tasks." retry={() => void tasks.refetch()} />}
    {!showSkeleton && tasks.data && <>
      {visible.length ? <TaskList tasks={visible} profile={profile} project={data}
        expanded={expanded} onToggle={toggle} onEdit={setEdit} onDelete={setRemove} /> :
        <EmptyState title={q || filters.priority || filters.assignee_id ? 'No tasks match these filters'
          : page > 1 ? 'No tasks on this page' : 'No tasks in this status'}>
          {!q && !filters.priority && !filters.assignee_id && page === 1 &&
            <Button variant="secondary" onClick={() => setCreate(true)}>Create a task</Button>}
        </EmptyState>}
      <Pagination page={page} limit={LIMIT} total={tasks.data.total} busy={tasks.isPlaceholderData}
        setPage={next => update({ page: next > 1 ? String(next) : '' })} />
    </>}
    {(create || edit) && <NewTaskModal projectId={projectId} defaultStatus={filters.status} task={edit ?? undefined}
      onClose={() => { setEdit(null); setCreate(false) }} />}
    {remove && <DeleteTaskDialog task={remove} onClose={() => setRemove(null)} />}
  </>
}
