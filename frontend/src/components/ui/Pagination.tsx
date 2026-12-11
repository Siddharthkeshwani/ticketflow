import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from './Button'

export function Pagination({ total, page, limit, busy, setPage }:
  { total: number; page: number; limit: number; busy?: boolean; setPage: (page: number) => void }) {
  const last = Math.max(1, Math.ceil(total / limit))
  if (last === 1 && page === 1) return null
  return <nav className="pagination" aria-label="Pagination">
    <span>{page > last ? 'Page out of range' : 'Page ' + page + ' of ' + last}</span>
    <Button variant="secondary" aria-label="Previous page" disabled={page <= 1 || busy}
      onClick={() => setPage(Math.min(page - 1, last))}><ChevronLeft size={17} /></Button>
    <Button variant="secondary" aria-label="Next page" disabled={page >= last || busy}
      onClick={() => setPage(page + 1)}><ChevronRight size={17} /></Button>
  </nav>
}
