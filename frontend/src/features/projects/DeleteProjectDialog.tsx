import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Modal } from '../../components/ui/Modal'
import { explain } from '../../lib/api'
import type { Project } from '../../types/api'
import { deleteProject, projectsKey } from './projects-api'

export function DeleteProjectDialog({ project, onClose }: { project: Project; onClose: () => void }) {
  const [confirm, setConfirm] = useState('')
  const client = useQueryClient()
  const mutation = useMutation({
    mutationFn: () => deleteProject(project.id, confirm),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: projectsKey })
      toast.success('Project deleted.')
      onClose()
    },
    onError: error => toast.error(explain(error)),
  })
  return <Modal title="Delete project" onClose={onClose} busy={mutation.isPending}>
    <form className="form-stack" onSubmit={event => {
      event.preventDefault()
      if (confirm === project.key && !mutation.isPending) mutation.mutate()
    }}>
      <p>This permanently deletes {project.name}, its tasks and their subtasks.</p>
      <label>Type <strong>{project.key}</strong> to confirm<Input autoFocus value={confirm} autoComplete="off"
        onChange={event => setConfirm(event.target.value)} /></label>
      {mutation.error && <p role="alert" className="inline-error">{explain(mutation.error)}</p>}
      <div className="modal-footer"><Button variant="secondary" onClick={onClose} disabled={mutation.isPending}>Cancel</Button>
        <Button variant="danger" type="submit" busy={mutation.isPending} disabled={confirm !== project.key}>Delete project</Button></div>
    </form>
  </Modal>
}
