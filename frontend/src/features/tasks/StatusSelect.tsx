import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Select } from '../../components/ui/Select'
import { explain } from '../../lib/api'
import { STATUSES } from '../../lib/constants'
import type { Page, Project, Status, Task } from '../../types/api'
import { projectKey, projectsKey } from '../projects/projects-api'
import { moveTask, tasksKey } from './tasks-api'

export function StatusSelect({ task, allowed }: { task: Task; allowed: boolean }) {
  const client = useQueryClient()
  const taskList = tasksKey(task.project_id)
  const summary = projectKey(task.project_id)
  const mutationKey = ['task-status', task.project_id]

  function adjust(project: Project, from: Status, to: Status) {
    const fromCount = `${from}_count` as const
    const toCount = `${to}_count` as const
    return { ...project, [fromCount]: Math.max(0, project[fromCount] - 1), [toCount]: project[toCount] + 1 }
  }

  const mutation = useMutation({
    mutationKey,
    mutationFn: (status: Status) => moveTask(task.id, status),
    onMutate: async status => {
      await Promise.all([client.cancelQueries({ queryKey: taskList }), client.cancelQueries({ queryKey: summary }),
        client.cancelQueries({ queryKey: projectsKey })])
      const previous = client.getQueriesData<Page<Task>>({ queryKey: taskList })
      for (const [key, data] of previous) {
        if (data?.items.some(item => item.id === task.id)) {
          client.setQueryData<Page<Task>>(key, current => current ? {
            ...current, items: current.items.filter(item => item.id !== task.id), total: Math.max(0, current.total - 1),
          } : current)
        }
      }
      client.setQueryData<Project>(summary, project => project ? adjust(project, task.status, status) : project)
      client.setQueriesData<Page<Project>>({ queryKey: projectsKey }, current => current ? {
        ...current, items: current.items.map(project => project.id === task.project_id ? adjust(project, task.status, status) : project),
      } : current)
      return previous
    },
    onError: (error, status, previous) => {
      for (const [key, data] of previous ?? []) {
        const index = data?.items.findIndex(item => item.id === task.id) ?? -1
        if (index >= 0) client.setQueryData<Page<Task>>(key, current => {
          if (!current || current.items.some(item => item.id === task.id)) return current
          const items = [...current.items]
          items.splice(index, 0, task)
          return { ...current, items, total: current.total + 1 }
        })
      }
      client.setQueryData<Project>(summary, project => project ? adjust(project, status, task.status) : project)
      client.setQueriesData<Page<Project>>({ queryKey: projectsKey }, current => current ? {
        ...current, items: current.items.map(project => project.id === task.project_id ? adjust(project, status, task.status) : project),
      } : current)
      toast.error(explain(error))
    },
    onSuccess: (_result, status) => toast.success('Moved to ' + STATUSES.find(item => item.value === status)?.label + '.'),
    onSettled: () => {
      if (client.isMutating({ mutationKey }) !== 1) return
      void client.invalidateQueries({ queryKey: taskList })
      void client.invalidateQueries({ queryKey: summary })
      void client.invalidateQueries({ queryKey: projectsKey })
    },
  })
  if (!allowed) return <span className="muted">{STATUSES.find(item => item.value === task.status)?.label}</span>
  return <Select className="row-status" aria-label={'Status for ' + task.key} value={task.status}
    disabled={mutation.isPending} onChange={event => {
      const status = STATUSES.find(item => item.value === event.target.value)?.value
      if (status && status !== task.status) mutation.mutate(status)
    }}>{STATUSES.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}</Select>
}
