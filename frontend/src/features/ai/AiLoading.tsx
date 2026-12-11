import { useEffect, useState } from 'react'
import { Skeleton } from '../../components/ui/Skeleton'

const STEPS = ['Analysing your title', 'Drafting description', 'Planning subtasks', 'Running safety checks']

export function AiLoading() {
  const [step, setStep] = useState(0)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = window.setInterval(() => setStep(value => Math.min(value + 1, STEPS.length - 1)), 1500)
    return () => window.clearInterval(timer)
  }, [])
  return <section className="ai-panel" aria-busy="true" aria-label="Drafting task">
    <p role="status">{STEPS[step]}…</p><Skeleton count={2} />
  </section>
}
