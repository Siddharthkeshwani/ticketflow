import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '../../components/ui/Button'
import { Checkbox } from '../../components/ui/Checkbox'
import { Input } from '../../components/ui/Input'
import { explain } from '../../lib/api'
import type { Page, Subtask, Task } from '../../types/api'
import { addSubtask, deleteSubtask, tasksKey, toggleSubtask } from './tasks-api'

export function SubtaskList({ task, allowed }: { task: Task; allowed: boolean }) {
  const client = useQueryClient()
  const queryKey = tasksKey(task.project_id)
  const refresh = () => client.invalidateQueries({ queryKey })
  const [title, setTitle] = useState('')

  function update(step: Subtask, done: boolean) {
    client.setQueriesData<Page<Task>>({ queryKey }, data => data && ({
      ...data, items: data.items.map(item => item.id !== task.id ? item : {
        ...item, subtasks: item.subtasks.map(child => child.id === step.id ? { ...child, is_done: done } : child),
      }),
    }))
  }
  const toggle = useMutation({
    mutationFn: (step: Subtask) => toggleSubtask(step.id, !step.is_done),
    onMutate: async step => {
      await client.cancelQueries({ queryKey })
      update(step, !step.is_done)
    },
    onSuccess: step => toast.success(step.is_done ? 'Subtask completed.' : 'Subtask reopened.'),
    onError: (error, step) => { update(step, step.is_done); toast.error(explain(error)) },
    onSettled: refresh,
  })
  const add = useMutation({
    mutationFn: () => addSubtask(task.id, title.trim()),
    onSuccess: () => { setTitle(''); toast.success('Subtask added.'); return refresh() },
    onError: error => toast.error(explain(error)),
  })
  const remove = useMutation({
    mutationFn: deleteSubtask,
    onSuccess: () => { toast.success('Subtask deleted.'); return refresh() },
    onError: error => toast.error(explain(error)),
  })

  const busy = add.isPending || remove.isPending || toggle.isPending
  return <section className="subtask-section" aria-label={'Subtasks for ' + task.key}>
    <h3>Subtasks</h3>
    {!task.subtasks.length && <p className="muted">No subtasks yet.</p>}
    {!!task.subtasks.length && <ul className="subtask-list">{task.subtasks.map(step => <li key={step.id}>
      <label className={step.is_done ? 'completed' : ''}>
        <Checkbox checked={step.is_done} disabled={!allowed || busy} onChange={() => toggle.mutate(step)} />{step.title}
      </label>
      {allowed && <Button variant="ghost" aria-label={'Delete subtask: ' + step.title} disabled={busy}
        busy={remove.isPending && remove.variables === step.id} onClick={() => remove.mutate(step.id)}><Trash2 size={16} /></Button>}
    </li>)}</ul>}
    {allowed && task.subtasks.length < 50 && <form className="inline-form" onSubmit={event => {
      event.preventDefault()
      if (!busy && title.trim()) add.mutate()
    }}><Input aria-label="New subtask" placeholder="Add a subtask" value={title} maxLength={200}
      onChange={event => setTitle(event.target.value)} /><Button variant="secondary" type="submit"
        disabled={!title.trim() || busy} busy={add.isPending}><Plus size={16} /> Add</Button></form>}
    {allowed && task.subtasks.length >= 50 && <p className="muted">This task has reached the 50-subtask limit.</p>}
  </section>
}
