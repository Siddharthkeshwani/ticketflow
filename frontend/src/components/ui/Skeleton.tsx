export function Skeleton({ kind = 'row', count = 4 }: { kind?: 'card' | 'row'; count?: number }) {
  return <div className={kind === 'card' ? 'project-grid' : 'stack'} role="status" aria-label="Loading">
    {Array.from({ length: count }, (_, index) => <div key={index} className={'skeleton skeleton-' + kind} />)}
  </div>
}
