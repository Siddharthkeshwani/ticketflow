import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Modal } from '../../components/ui/Modal'
import { Select } from '../../components/ui/Select'
import { Textarea } from '../../components/ui/Textarea'
import { aiUsageKey, useAiUsage } from '../../hooks/use-ai-usage'
import { ApiError, explain } from '../../lib/api'
import { PRIORITIES, STATUSES } from '../../lib/constants'
import type { Draft, Priority, Review, Status, Task, TaskInput } from '../../types/api'
import { generateDraft, reviewDraft } from '../ai/ai-api'
import { AiDraftButton } from '../ai/AiDraftButton'
import { AiLoading } from '../ai/AiLoading'
import { AiReviewPanel } from '../ai/AiReviewPanel'
import type { AcceptedDraft } from '../ai/AiReviewPanel'
import { projectKey, projectsKey } from '../projects/projects-api'
import { AssigneePicker } from './TaskFilters'
import { createTask, editTask, tasksKey } from './tasks-api'

type ModalProps = { projectId: string; defaultStatus: Status; task?: Task; onClose: () => void }
type Step = { id: string; title: string }

export function NewTaskModal(props: ModalProps) {
  return <TaskForm {...props} />
}

function DraftUsage({ remaining }: { remaining: number }) {
  const usage = useAiUsage()
  if (!usage.data) return null
  const { used_last_minute, limit_minute, used_today, limit_day } = usage.data
  return <div className="muted usage" aria-live="off">
    <span>{used_last_minute}/{limit_minute} this minute</span>
    <span>{used_today}/{limit_day} in 24 hours</span>
    {remaining > 0 && <span>Try again in {remaining}s</span>}
  </div>
}

function TaskForm({ projectId, defaultStatus, task, onClose }: ModalProps) {
  const client = useQueryClient()
  const [title, setTitle] = useState(task?.title ?? '')
  const [description, setDescription] = useState(task?.description ?? '')
  const [priority, setPriority] = useState<Priority>(task?.priority ?? 'medium')
  const [assignee, setAssignee] = useState(task?.assignee_id ?? '')
  const [dueDate, setDueDate] = useState(task?.due_date ?? '')
  const [status, setStatus] = useState(defaultStatus)
  const [steps, setSteps] = useState<Step[]>([])
  const [draft, setDraft] = useState<Draft | null>(null)
  const [accepted, setAccepted] = useState<string | undefined>()
  const [formError, setFormError] = useState('')
  const [aiError, setAiError] = useState('')
  const [retryAt, setRetryAt] = useState(0)
  const [seconds, setSeconds] = useState(0)

  useEffect(() => {
    if (!retryAt) return
    const tick = () => {
      const left = Math.max(0, Math.ceil((retryAt - Date.now()) / 1000))
      setSeconds(left)
      if (!left) setRetryAt(0)
    }
    tick()
    const timer = window.setInterval(tick, 1000)
    return () => window.clearInterval(timer)
  }, [retryAt])

  const save = useMutation({
    mutationFn: (input: TaskInput) => task ? editTask(task.id, input) : createTask(projectId, {
      ...input, status, subtasks: steps.map(step => step.title.trim()), ai_draft_id: accepted,
    }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: tasksKey(projectId) })
      void client.invalidateQueries({ queryKey: projectKey(projectId) })
      void client.invalidateQueries({ queryKey: projectsKey })
      toast.success(task ? 'Task updated.' : 'Task created.')
      onClose()
    },
    onError: error => { setFormError(explain(error)); toast.error(explain(error)) },
  })

  const generate = useMutation({
    mutationFn: async () => {
      if (draft) {
        await reviewDraft(draft.draft_id, 'rejected')
        setDraft(null)
      }
      return generateDraft(projectId, title.trim(), description.trim())
    },
    onSuccess: setDraft,
    onError: error => {
      if (error instanceof ApiError && error.code === 'ai_rate_limited') {
        const wait = error.retryAfter || 60
        setSeconds(wait)
        setRetryAt(Date.now() + wait * 1000)
        setAiError('')
      } else if (error instanceof ApiError && error.code === 'ai_input_blocked') {
        setAiError("This request can't be processed. Rephrase the task.")
      } else {
        setAiError(explain(error))
      }
    },
    onSettled: () => { void client.invalidateQueries({ queryKey: aiUsageKey }) },
  })

  const review = useMutation({
    mutationFn: ({ decision, values }: { decision: Review; values?: AcceptedDraft }) => {
      if (!draft) throw new Error('Generate a draft to review it.')
      return reviewDraft(draft.draft_id, decision).then(() => ({ id: draft.draft_id, values, priority: draft.suggested_priority }))
    },
    onSuccess: ({ id, values, priority: suggested }) => {
      if (values) {
        setAccepted(id)
        setDescription(values.description)
        setSteps(values.subtasks.map(value => ({ id: crypto.randomUUID(), title: value })))
        setPriority(suggested)
        toast.success('Draft added to the task form.')
      } else toast.success('Draft rejected.')
      setDraft(null)
    },
    onError: error => setAiError(explain(error)),
  })

  const busy = generate.isPending || review.isPending || save.isPending
  const canDraft = title.trim().length >= 5 && description.trim().length <= 2000 && !seconds && !busy

  function startDraft() {
    if (!canDraft) return
    setAiError('')
    generate.mutate()
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    if (title.trim().length < 3 || steps.some(step => !step.title.trim())) {
      setFormError('Enter a task title and a title for each subtask.')
      return
    }
    setFormError('')
    save.mutate({ title: title.trim(), description: description.trim(), priority,
      assignee_id: assignee || null, due_date: dueDate || null })
  }

  return <Modal title={task ? 'Edit ' + task.key : 'New task'} onClose={onClose} busy={busy}>
    <form className="form-stack" onSubmit={submit}>
    <div className="title-with-ai">
      <label>Title<Input autoFocus required minLength={3} maxLength={200} value={title} disabled={busy}
        onChange={event => setTitle(event.target.value)} /></label>
      {!task && <AiDraftButton busy={generate.isPending} disabled={!canDraft || !!draft} onClick={startDraft} />}
    </div>
    {!task && <>
      <DraftUsage remaining={seconds} />
      {description.trim().length > 2000 && <small className="muted">AI Draft accepts up to 2,000 description characters.</small>}
      {generate.isPending && <AiLoading />}
      {!generate.isPending && draft && <AiReviewPanel key={draft.draft_id} draft={draft} busy={review.isPending}
        disableRegenerate={!canDraft} regenerate={startDraft} onReview={(decision, values) => {
          setAiError('')
          review.mutate({ decision, values })
        }} />}
      {aiError && <p className="inline-error" role="alert">{aiError}</p>}
      {seconds > 0 && <span className="sr-only" role="status">AI draft rate limit reached.</span>}
    </>}
    <label>Description<Textarea value={description} maxLength={4000} disabled={busy}
      onChange={event => setDescription(event.target.value)} /></label>
    <div className="form-columns">
      <label>Priority<Select value={priority} onChange={event => setPriority(event.target.value as Priority)}>
        {PRIORITIES.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
      </Select></label>
      <label>Due date<Input type="date" value={dueDate} onChange={event => setDueDate(event.target.value)} /></label>
    </div>
    {!task && <label>Status<Select value={status} onChange={event => setStatus(event.target.value as Status)}>
      {STATUSES.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
    </Select></label>}
    <fieldset><legend>Assignee</legend><AssigneePicker selected={task?.assignee} value={assignee} onChange={setAssignee} /></fieldset>
    {!task && <fieldset className="draft-steps"><legend>Subtasks</legend>
      {steps.map((step, index) => <div key={step.id} className="inline-form"><Input value={step.title} required
        maxLength={200} aria-label={'Subtask ' + (index + 1)} onChange={event =>
          setSteps(steps.map(item => item.id === step.id ? { ...item, title: event.target.value } : item))} />
        <Button variant="ghost" aria-label={'Remove subtask ' + (index + 1)} onClick={() =>
          setSteps(steps.filter(item => item.id !== step.id))}><X size={17} /></Button></div>)}
      <Button variant="secondary" disabled={steps.length >= 20} onClick={() =>
        setSteps([...steps, { id: crypto.randomUUID(), title: '' }])}><Plus size={16} /> Add subtask</Button>
    </fieldset>}
    {formError && <p className="inline-error" role="alert">{formError}</p>}
    <div className="modal-footer"><Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
      <Button type="submit" busy={save.isPending} disabled={busy}>{task ? 'Save changes' : 'Create task'}</Button></div>
    </form>
  </Modal>
}
