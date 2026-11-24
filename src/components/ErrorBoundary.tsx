import { Component, type ErrorInfo, type ReactNode } from 'react'

type State = { error: Error | null }

/** Shows a friendly message instead of a blank page if something crashes. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Risse crashed:', error, info.componentStack)
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="flex h-full items-center justify-center bg-paper p-40">
        <div className="w-640 rounded-panel bg-white px-48 py-40 shadow-card">
          <h1 className="text-name font-bold text-ink">Something went wrong</h1>
          <p className="mt-12 text-body text-subtle">The page hit an error. Reloading usually fixes it.</p>
          <pre className="mt-16 max-h-160 overflow-auto rounded-control bg-chip/60 p-14 text-caption whitespace-pre-wrap text-ink">
            {this.state.error.message}
          </pre>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-20 h-49 rounded-full bg-orange px-24 text-body text-paper hover:bg-flame"
          >
            Reload
          </button>
        </div>
      </div>
    )
  }
}
