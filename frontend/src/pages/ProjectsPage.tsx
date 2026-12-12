import { useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Plus, Search } from 'lucide-react'
import { useOutletContext, useSearchParams } from 'react-router-dom'
import { Button } from '../components/ui/Button'
import { EmptyState } from '../components/ui/EmptyState'
import { ErrorState } from '../components/ui/ErrorState'
import { Input } from '../components/ui/Input'
import { Pagination } from '../components/ui/Pagination'
import { Skeleton } from '../components/ui/Skeleton'
import { CreateProjectModal } from '../features/projects/CreateProjectModal'
import { DeleteProjectDialog } from '../features/projects/DeleteProjectDialog'
import { ProjectList } from '../features/projects/ProjectList'
import { listProjects, projectsKey } from '../features/projects/projects-api'
import { useAuth } from '../hooks/use-auth'
import { useUrlSearch } from '../hooks/use-debounce'
import { pageNumber } from '../lib/format'
import type { Profile, Project } from '../types/api'

const LIMIT = 12

export default function ProjectsPage() {
  const profile = useOutletContext<Profile>()
  const { session } = useAuth()
  const [params, setParams] = useSearchParams()
  const q = (params.get('q') ?? '').slice(0, 200)
  const page = pageNumber(params.get('page'))
  const [create, setCreate] = useState(false)
  const [edit, setEdit] = useState<Project | null>(null)
  const [remove, setRemove] = useState<Project | null>(null)
  const [search, setSearch] = useUrlSearch(q, value => setParams(previous => {
    const next = new URLSearchParams(previous)
    if (value) next.set('q', value)
    else next.delete('q')
    next.delete('page')
    return next
  }, { replace: true }))

  const projects = useQuery({
    queryKey: [...projectsKey, q, page], enabled: !!session, placeholderData: keepPreviousData,
    queryFn: ({ signal }) => listProjects(q, LIMIT, (page - 1) * LIMIT, signal),
  })

  return <>
    <div className="page-heading"><div><h1>Projects</h1><p className="muted">Browse projects and track the work in each one.</p></div></div>
    <div className="index-tools">
      <label className="search-field"><Search size={18} aria-hidden />
        <Input type="search" aria-label="Search projects" placeholder="Search projects" maxLength={200}
          value={search} onChange={event => setSearch(event.target.value)} /></label>
      <Button onClick={() => setCreate(true)}><Plus size={18} aria-hidden /> New project</Button>
    </div>
    {projects.isPending && <Skeleton kind="card" count={3} />}
    {projects.isError && <ErrorState message="Could not load projects." retry={() => void projects.refetch()} />}
    {projects.data && <>
      {projects.data.items.length ? <ProjectList projects={projects.data.items} profile={profile}
        onDelete={setRemove} onEdit={setEdit} /> :
        <EmptyState title={q ? 'No projects match your search' : page > 1 ? 'No projects on this page' : 'No projects yet'}>
          {!q && page === 1 && <Button variant="secondary" onClick={() => setCreate(true)}>Create a project</Button>}
        </EmptyState>}
      <Pagination total={projects.data.total} page={page} limit={LIMIT} busy={projects.isPlaceholderData}
        setPage={nextPage => setParams(previous => {
          const next = new URLSearchParams(previous)
          if (nextPage === 1) next.delete('page')
          else next.set('page', String(nextPage))
          return next
        })} />
    </>}
    {(create || edit) && <CreateProjectModal project={edit ?? undefined}
      onClose={() => { setCreate(false); setEdit(null) }} />}
    {remove && <DeleteProjectDialog project={remove} onClose={() => setRemove(null)} />}
  </>
}
