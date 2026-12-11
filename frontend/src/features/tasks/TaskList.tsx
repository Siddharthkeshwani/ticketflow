import type { Profile, Project, Task } from '../../types/api'
import { TaskRow } from './TaskRow'

export function TaskList({ tasks, expanded, onToggle, onEdit, onDelete, project, profile }: {
  tasks: Task[]; expanded: Set<string>; onToggle: (id: string) => void
  onEdit: (task: Task) => void; onDelete: (task: Task) => void; project: Project; profile: Profile
}) {
  return <div className="stack">{tasks.map(task => <TaskRow key={task.id} task={task} project={project}
    profile={profile} expanded={expanded.has(task.id)} onToggle={() => onToggle(task.id)}
    onEdit={() => onEdit(task)} onDelete={() => onDelete(task)} />)}</div>
}
