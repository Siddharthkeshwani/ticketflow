import { Component } from 'react'
import type { ReactNode } from 'react'
import { ErrorState } from './ui/ErrorState'

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed
      ? <main className="center"><ErrorState message="TicketFlow encountered an error."
          retry={() => window.location.reload()} /></main>
      : this.props.children
  }
}
