import { useState } from 'react'
import type { FormEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Modal } from '../../components/ui/Modal'
import { Textarea } from '../../components/ui/Textarea'
import { ApiError, explain } from '../../lib/api'
import { PROJECT_KEY } from '../../lib/constants'
import type { Project } from '../../types/api'
import { createProject, editProject, projectKey, projectsKey } from './projects-api'

export function CreateProjectModal({ onClose, project }: { onClose: () => void; project?: Project }) {
  const client = useQueryClient()
  const [key, setKey] = useState(project?.key ?? '')
  const [name, setName] = useState(project?.name ?? '')
  const [description, setDescription] = useState(project?.description ?? '')
  const [error, setError] = useState('')
  const mutation = useMutation({
    mutationFn: () => project
      ? editProject(project.id, { name: name.trim(), description: description.trim() })
      : createProject({ key, name: name.trim(), description: description.trim() }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: projectsKey })
      if (project) void client.invalidateQueries({ queryKey: projectKey(project.id) })
      toast.success(project ? 'Project updated.' : 'Project created.')
      onClose()
    },
    onError: (failure) => {
      setError(explain(failure))
      if (!(failure instanceof ApiError && failure.code === 'project_key_taken')) toast.error(explain(failure))
    },
  })

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!PROJECT_KEY.test(key) || name.trim().length < 2) {
      setError('Enter a valid project key and a name of at least two characters.')
      return
    }
    setError('')
    mutation.mutate()
  }

  return <Modal title={project ? 'Edit project' : 'New project'} onClose={onClose} busy={mutation.isPending}>
    <form className="form-stack" onSubmit={submit}>
      <label>Project key<Input autoFocus={!project} required value={key} disabled={Boolean(project)}
        onChange={event => setKey(event.target.value.toUpperCase())} maxLength={6} placeholder="PAY" />
        {!project && <small>2 to 6 characters. Start with a letter and use uppercase letters or digits.</small>}</label>
      <label>Name<Input autoFocus={Boolean(project)} required minLength={2} maxLength={80} value={name}
        onChange={event => setName(event.target.value)} /></label>
      <label>Description<Textarea maxLength={500} value={description} onChange={event => setDescription(event.target.value)} /></label>
      {error && <p className="inline-error" role="alert">{error}</p>}
      <div className="modal-footer"><Button variant="secondary" disabled={mutation.isPending} onClick={onClose}>Cancel</Button>
        <Button type="submit" busy={mutation.isPending}>{project ? 'Save changes' : 'Create project'}</Button></div>
    </form>
  </Modal>
}
