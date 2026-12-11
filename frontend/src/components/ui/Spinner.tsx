import { LoaderCircle } from 'lucide-react'

export function Spinner({ label }: { label?: string }) {
  return <span className="spinner" role={label ? 'status' : undefined} aria-label={label} aria-hidden={!label}>
    <LoaderCircle size={17} />
  </span>
}
