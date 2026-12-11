import type { TextareaHTMLAttributes } from 'react'

export function Textarea({ className = '', rows = 4, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} rows={rows} className={'field ' + className} />
}
