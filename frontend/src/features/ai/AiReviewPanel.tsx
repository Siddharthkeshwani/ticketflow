import { useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import { PriorityBadge } from '../../components/PriorityBadge'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Checkbox } from '../../components/ui/Checkbox'
import { Textarea } from '../../components/ui/Textarea'
import type { Draft, Review } from '../../types/api'

export type AcceptedDraft = { description: string; subtasks: string[] }
type Props = {
  draft: Draft; busy: boolean; disableRegenerate: boolean; regenerate: () => void
  onReview: (decision: Review, values?: AcceptedDraft) => void
}

export function AiReviewPanel({ draft, busy, disableRegenerate, regenerate, onReview }: Props) {
  const [description, setDescription] = useState(draft.description)
  const [included, setIncluded] = useState(draft.subtasks.map(() => true))
  const [verified, setVerified] = useState(false)
  const subtasks = draft.subtasks.filter((_, index) => included[index])
  const edited = description.trim() !== draft.description || subtasks.length !== draft.subtasks.length
  return <section className="ai-panel form-stack" aria-label="Review AI draft">
    <div className="review-heading"><h3>{draft.needs_clarification ? 'Clarify your task' : 'Review AI draft'}</h3>
      {draft.model_used && <Badge tone="accent">{draft.model_used}</Badge>}
      {draft.fallback_used && <Badge>Fallback model used</Badge>}</div>
    {draft.needs_clarification ? <ul className="question-list">{draft.clarifying_questions.map(question =>
      <li key={question}>{question}</li>)}</ul> : <>
      <label>Draft description<Textarea value={description} maxLength={1200} disabled={busy}
        onChange={event => { setVerified(false); setDescription(event.target.value) }} /></label>
      <fieldset className="review-steps"><legend>Suggested subtasks</legend>
        {draft.subtasks.map((step, index) => <label key={step} className="check-label">
          <Checkbox checked={included[index]} disabled={busy} onChange={event => {
            setVerified(false)
            setIncluded(included.map((value, position) => position === index ? event.target.checked : value))
          }} />{step}</label>)}
      </fieldset>
      <div className="review-heading"><span>Suggested priority</span><PriorityBadge priority={draft.suggested_priority} /></div>
    </>}
    {!!draft.warnings.length && <ul className="review-warnings">{draft.warnings.map((warning, index) =>
      <li key={warning.code + index}><AlertTriangle size={15} aria-hidden />{warning.message}</li>)}</ul>}
    {draft.strict_review && !draft.needs_clarification && <label className="check-label">
      <Checkbox checked={verified} disabled={busy} onChange={event => setVerified(event.target.checked)} />
      I have verified this draft
    </label>}
    <div className="actions review-actions">
      <Button variant="ghost" disabled={busy} onClick={() => onReview('rejected')}>Reject</Button>
      <Button variant="secondary" disabled={busy || disableRegenerate} onClick={regenerate}>Regenerate</Button>
      {!draft.needs_clarification &&
        <Button disabled={draft.strict_review && !verified} busy={busy} onClick={() =>
          onReview(edited ? 'edited' : 'accepted', { description: description.trim(), subtasks })}>Accept draft</Button>}
    </div>
  </section>
}
