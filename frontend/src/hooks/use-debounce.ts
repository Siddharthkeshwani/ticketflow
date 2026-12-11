import { useEffect, useRef, useState } from 'react'

export function useDebounce<T>(value: T, delay = 300) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay)
    return () => window.clearTimeout(timer)
  }, [value, delay])
  return debounced
}

export function useUrlSearch(value: string, update: (value: string) => void) {
  const [draft, setDraft] = useState(value)
  const timeout = useRef<number | undefined>(undefined)
  const currentUpdate = useRef(update)

  useEffect(() => { currentUpdate.current = update }, [update])
  useEffect(() => {
    setDraft(value)
    return () => window.clearTimeout(timeout.current)
  }, [value])

  function setSearch(next: string) {
    setDraft(next)
    window.clearTimeout(timeout.current)
    if (next.trim() !== value) {
      timeout.current = window.setTimeout(() => currentUpdate.current(next.trim()), 300)
    }
  }

  return [draft, setSearch] as const
}
