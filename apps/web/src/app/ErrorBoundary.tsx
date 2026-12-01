import { Component, type ErrorInfo, type ReactNode } from "react";

/**
 * Catches an error thrown while drawing the page below it and shows `fallback` instead of a blank
 * screen. The details go to the console only, never to the visitor. Changing `resetKey` (the route)
 * clears the error, so moving to another page works again.
 */
export class ErrorBoundary extends Component<{ fallback: ReactNode; resetKey?: string; children: ReactNode }, { failed: boolean; key?: string }> {
  state: { failed: boolean; key?: string } = { failed: false, key: this.props.resetKey };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  static getDerivedStateFromProps(props: { resetKey?: string }, state: { failed: boolean; key?: string }) {
    return props.resetKey !== state.key ? { failed: false, key: props.resetKey } : null;
  }

  componentDidCatch(error: unknown, info: ErrorInfo): void {
    console.error("Cartouche: a page crashed while drawing", error, info.componentStack);
  }

  render(): ReactNode {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
