import { STATUSES } from '../lib/constants'
import type { Project, Status } from '../types/api'

export function StatusTabs({ project, active, onChange }:
  { project: Project; active: Status; onChange: (status: Status) => void }) {
  return <nav className="status-tabs" aria-label="Task status">
    {STATUSES.map(({ value, label }) => <button type="button" key={value} aria-pressed={active === value}
      className={active === value ? 'active' : ''} onClick={() => onChange(value)}>
      <span className={'status-dot ' + value} aria-hidden />{label} <span className="tab-count">{project[`${value}_count` as const]}</span>
    </button>)}
  </nav>
}
