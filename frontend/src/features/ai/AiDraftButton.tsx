import { Sparkles } from 'lucide-react'
import { Button } from '../../components/ui/Button'

export function AiDraftButton({ disabled, busy, onClick }: { disabled: boolean; busy: boolean; onClick: () => void }) {
  return <Button variant="secondary" className="ai-button" busy={busy} disabled={disabled} onClick={onClick}>
    {!busy && <Sparkles size={17} />} AI Draft
  </Button>
}
