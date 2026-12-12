import { Pencil, Trash2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { STATUSES } from '../../lib/constants'
import { initials } from '../../lib/format'
import type { Profile, Project } from '../../types/api'

export function ProjectCard({ project, profile, onDelete, onEdit }: {
  project: Project; profile: Profile; onDelete: () => void; onEdit: () => void
}) {
  const canManage = profile.role === 'admin' || project.owner_id === profile.id
  const counts = STATUSES.map(({ value, label }) => ({ value, label, count: project[`${value}_count`] }))
  return <article className="project-card">
    <div className="project-identity">
      <div className="project-name">
        <h2><Link to={'/projects/' + project.id}>{project.name}</Link></h2>
        <Badge>{project.key}</Badge>
      </div>
      {project.description && <p className="project-description">{project.description}</p>}
    </div>
    <div className="project-progress">
      <div className="project-progress-track" aria-hidden="true">
        {counts.filter(item => item.count > 0).map(({ value, count }) =>
          <span key={value} data-status={value} style={{ flexGrow: count }} />)}
      </div>
      <dl className="project-counts">{counts.map(({ value, label, count }) =>
        <div key={value}><dt>{label}</dt><dd>{count}</dd></div>)}</dl>
    </div>
    <footer className="project-record">
      <div className="project-owner">
        {project.owner_name && <span className="avatar" aria-hidden>{initials(project.owner_name)}</span>}
        <span>{project.owner_name ?? 'No owner'}</span>
      </div>
      <span className="project-total">{project.total_count} {project.total_count === 1 ? 'task' : 'tasks'}</span>
    </footer>
    <div className="actions project-actions">
      {canManage && <>
        <Button variant="ghost" aria-label={'Edit ' + project.key} title="Edit project" onClick={onEdit}><Pencil size={16} aria-hidden /></Button>
        <Button variant="ghost" aria-label={'Delete ' + project.key} title="Delete project" onClick={onDelete}><Trash2 size={16} aria-hidden /></Button>
      </>}
    </div>
  </article>
}
