import { CircleAlert } from 'lucide-react'
import { Button } from './Button'

export function ErrorState({ message, retry }: { message: string; retry: () => void }) {
  return <section className="message-panel" role="alert">
    <CircleAlert size={22} aria-hidden /><h2>{message}</h2>
    <Button variant="secondary" onClick={retry}>Retry</Button>
  </section>
}
