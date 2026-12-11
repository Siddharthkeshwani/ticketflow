import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { explain } from '../../lib/api'
import type { Task } from '../../types/api'
import { projectKey, projectsKey } from '../projects/projects-api'
import { deleteTask, tasksKey } from './tasks-api'

export function DeleteTaskDialog({ task, onClose }: { task: Task; onClose: () => void }) {
  const client = useQueryClient()
  const mutation = useMutation({
    mutationFn: () => deleteTask(task.id),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: tasksKey(task.project_id) })
      void client.invalidateQueries({ queryKey: projectKey(task.project_id) })
      void client.invalidateQueries({ queryKey: projectsKey })
      toast.success('Task deleted.')
      onClose()
    },
    onError: error => toast.error(explain(error)),
  })
  return <Modal title={'Delete ' + task.key} onClose={onClose} busy={mutation.isPending}>
    <div className="form-stack"><p>This permanently deletes “{task.title}” and its subtasks.</p>
      {mutation.error && <p className="inline-error" role="alert">{explain(mutation.error)}</p>}
      <div className="modal-footer"><Button autoFocus variant="secondary" disabled={mutation.isPending} onClick={onClose}>Cancel</Button>
        <Button variant="danger" busy={mutation.isPending} onClick={() => mutation.mutate()}>Delete task</Button></div>
    </div>
  </Modal>
}
