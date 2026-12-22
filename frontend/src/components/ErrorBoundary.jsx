import React from 'react';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
    this.lastError = null;
  }

  static getDerivedStateFromError() {
    // Update state so the next render will show the fallback UI
    return { hasError: true };
  }

  componentDidCatch() {
    // Store error for development fallback
    // Note: error info available but not stored to avoid unused var warning
    this.lastError = null;
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-8 text-center bg-[#050b14] text-white">
          <div className="flex flex-col items-center text-center gap-8 max-w-full">
            <h2 className="font-display text-3xl font-bold text-[#f1f5f9] mb-4">
              Something went wrong
            </h2>
            <p className="text-[#94a3b8] mb-8 max-w-xl">
              An unexpected error occurred. Please try again later.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="bg-[#00C8E8] text-[#080F1B] px-6 py-3 rounded-full font-extrabold uppercase tracking-wider hover:brightness-110 transition"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default ErrorBoundary;