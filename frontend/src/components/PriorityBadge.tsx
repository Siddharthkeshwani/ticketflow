import type { Priority } from '../types/api'
import { PRIORITIES } from '../lib/constants'
import { Badge } from './ui/Badge'

export function PriorityBadge({ priority }: { priority: Priority }) {
  return <Badge tone={priority}>{PRIORITIES.find(item => item.value === priority)?.label}</Badge>
}
