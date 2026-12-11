import { useEffect, useId, useRef } from 'react'
import type { ReactNode } from 'react'
import { X } from 'lucide-react'
import { Button } from './Button'

export function Modal({ title, onClose, children, busy = false }: {
  title: string; onClose: () => void; children: ReactNode; busy?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const label = useId()
  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    const trigger = document.activeElement
    dialog.showModal()
    return () => {
      dialog.close()
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus()
    }
  }, [])
  return <dialog ref={ref} className="modal" aria-labelledby={label}
    onCancel={event => { event.preventDefault(); if (!busy) onClose() }}>
    <header className="modal-header"><h2 id={label}>{title}</h2>
      <Button variant="ghost" aria-label="Close dialog" disabled={busy} onClick={onClose}><X size={19} /></Button>
    </header>
    {children}
  </dialog>
}
