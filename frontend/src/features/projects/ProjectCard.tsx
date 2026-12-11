import { ArrowUpRight, Pencil, Trash2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { STATUSES } from '../../lib/constants'
import type { Profile, Project } from '../../types/api'

export function ProjectCard({ project, profile, onDelete, onEdit }: {
  project: Project; profile: Profile; onDelete: () => void; onEdit: () => void
}) {
  const canManage = profile.role === 'admin' || project.owner_id === profile.id
  return <article className="project-card">
    <div className="card-heading"><Badge tone="accent">{project.key}</Badge>
      {canManage && <div className="actions">
        <Button variant="ghost" aria-label={'Edit ' + project.key} title="Edit project" onClick={onEdit}><Pencil size={16} /></Button>
        <Button variant="ghost" aria-label={'Delete ' + project.key} title="Delete project" onClick={onDelete}><Trash2 size={16} /></Button>
      </div>}
    </div>
    <h2><Link to={'/projects/' + project.id}>{project.name} <ArrowUpRight size={17} aria-hidden /></Link></h2>
    {project.description && <p className="project-description">{project.description}</p>}
    <div className="project-counts">{STATUSES.map(({ value, label }) =>
      <span key={value}><i className={'status-dot ' + value} aria-hidden />{label} <strong>{project[`${value}_count` as const]}</strong></span>)}</div>
    <footer><span>{project.owner_name ?? 'No owner'}</span>
      <span>{project.total_count} {project.total_count === 1 ? 'task' : 'tasks'}</span></footer>
  </article>
}
