import type { ButtonHTMLAttributes } from 'react'
import { Spinner } from './Spinner'

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  busy?: boolean
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost'
}

export function Button({ busy, variant = 'primary', className = '', disabled, children,
  type = 'button', ...props }: Props) {
  return <button {...props} type={type} className={'button ' + variant + ' ' + className}
    disabled={disabled || busy} aria-busy={busy || undefined}>
    {busy && <Spinner />}{children}
  </button>
}
