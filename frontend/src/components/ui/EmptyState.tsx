import type { ReactNode } from 'react'
import { Inbox } from 'lucide-react'

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return <section className="message-panel">
    <Inbox size={24} aria-hidden /><h2>{title}</h2>{children}
  </section>
}
