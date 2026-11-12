import { Component, type ReactNode } from "react";

/** If a screen crashes, show a way out instead of a blank page. Remounted on navigation via `key`. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <main className="scroll"><div className="empty" role="alert">
        <h1 className="h1">Something went wrong</h1>
        <p className="serif muted">This screen hit an error. Your chats, documents and artifacts are safe on this device.</p>
        <p className="muted" style={{ fontSize: 12 }}>{this.state.error.message}</p>
        <button className="btn primary" onClick={() => this.setState({ error: null })}>Try again</button>
        <button className="btn" onClick={() => location.reload()}>Restart the app</button>
      </div></main>
    );
  }
}
