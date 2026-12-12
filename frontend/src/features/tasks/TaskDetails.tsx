import { Pencil } from 'lucide-react'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { displayDate } from '../../lib/format'
import type { Task } from '../../types/api'
import { SubtaskList } from './SubtaskList'

export function TaskDetails({ task, allowed, onEdit }: { task: Task; allowed: boolean; onEdit: () => void }) {
  return <div className="task-details">
    <div className="task-copy">
      <div className="details-heading"><h3>Description</h3>
        {task.ai_generated && <Badge tone="accent">AI-assisted</Badge>}
        {allowed && <Button variant="secondary" className="edit-task" onClick={onEdit}><Pencil size={15} aria-hidden /> Edit</Button>}
      </div>
      <p className="task-description">{task.description || 'No description provided.'}</p>
    </div>
    <dl className="task-meta">
      <div><dt>Issue date</dt><dd>{displayDate(task.created_at)}</dd></div>
      <div><dt>Due date</dt><dd>{displayDate(task.due_date)}</dd></div>
      <div><dt>Assigned by</dt><dd>{task.reporter?.full_name ?? '—'}</dd></div>
      <div><dt>Assigned to</dt><dd>{task.assignee?.full_name ?? 'Unassigned'}</dd></div>
    </dl>
    <SubtaskList task={task} allowed={allowed} />
  </div>
}
