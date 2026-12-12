import { ChevronRight, ListChecks, Trash2 } from 'lucide-react'
import { PriorityBadge } from '../../components/PriorityBadge'
import { Button } from '../../components/ui/Button'
import { displayDate, initials, overdue } from '../../lib/format'
import type { Profile, Project, Task } from '../../types/api'
import { StatusSelect } from './StatusSelect'
import { TaskDetails } from './TaskDetails'

export function TaskRow({ task, project, profile, expanded, onToggle, onEdit, onDelete }: {
  task: Task; project: Project; profile: Profile; expanded: boolean
  onToggle: () => void; onEdit: () => void; onDelete: () => void
}) {
  const canDelete = profile.role === 'admin' || profile.id === project.owner_id || profile.id === task.reporter_id
  const canWrite = canDelete || profile.id === task.assignee_id
  const done = task.subtasks.filter(step => step.is_done).length
  const late = task.status !== 'released' && overdue(task.due_date)
  const panel = 'task-' + task.id
  return <article className="task-card">
    <div className="task-row">
      <h2 className="task-row-title">
        <button type="button" className="task-toggle" aria-expanded={expanded} aria-controls={panel}
          aria-label={(expanded ? 'Collapse ' : 'Expand ') + task.key + ' ' + task.title} onClick={onToggle}>
          <ChevronRight className={expanded ? 'expanded' : ''} size={18} aria-hidden />
          <span><span className="task-key">{task.key}</span><strong>{task.title}</strong></span>
        </button>
      </h2>
      <div className="task-row-meta">
        <PriorityBadge priority={task.priority} />
        <span className="row-assignee">{task.assignee && <span className="avatar" aria-hidden>{initials(task.assignee.full_name)}</span>}
          {task.assignee?.full_name ?? 'Unassigned'}
        </span>
        <span className={'row-date' + (late ? ' overdue' : '')}>{late && <span className="sr-only">Overdue: </span>}{displayDate(task.due_date)}</span>
        <span className="task-progress" aria-label={done + ' of ' + task.subtasks.length + ' subtasks complete'}><ListChecks size={16} aria-hidden />{done}/{task.subtasks.length}</span>
      </div>
      <div className="task-row-actions"><StatusSelect task={task} allowed={canWrite} />
        {canDelete && <Button variant="ghost" aria-label={'Delete ' + task.key} title="Delete task" onClick={onDelete}><Trash2 size={17} /></Button>}</div>
    </div>
    <div id={panel} hidden={!expanded}>{expanded && <TaskDetails task={task} allowed={canWrite} onEdit={onEdit} />}</div>
  </article>
}
