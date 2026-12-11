import type { Profile, Project } from '../../types/api'
import { ProjectCard } from './ProjectCard'

export function ProjectList({ projects, profile, onDelete, onEdit }: {
  projects: Project[]; profile: Profile; onDelete: (project: Project) => void; onEdit: (project: Project) => void
}) {
  return <div className="project-grid">{projects.map(project =>
    <ProjectCard key={project.id} project={project} profile={profile}
      onDelete={() => onDelete(project)} onEdit={() => onEdit(project)} />)}</div>
}
