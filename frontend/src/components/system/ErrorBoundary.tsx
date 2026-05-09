"use client";

import { Component, ErrorInfo, ReactNode } from "react";

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _errorInfo: ErrorInfo): void {
    // Intentionally quiet in UI; logging is handled by runtime/dev tools.
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
            <h2 className="text-xl font-semibold text-slate-900">Something went wrong</h2>
            <p className="mt-2 text-sm text-slate-600">Please refresh the page or try again in a moment.</p>
            <button className="mt-4 rounded-xl bg-[#C2410C] px-4 py-2 text-sm font-semibold text-white" onClick={() => window.location.reload()} type="button">Reload page</button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
