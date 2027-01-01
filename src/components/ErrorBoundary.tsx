import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('LWH ErrorBoundary:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#070709] text-[#F5F3EE] flex items-center justify-center px-6">
          <div className="max-w-md w-full border border-[#D4AF37]/25 bg-[#101114] p-8 text-center">
            <p className="text-xs tracking-[0.22em] text-[#D4AF37] uppercase mb-3">
              LUXURY WATCH HOUSE
            </p>
            <h1 className="font-display text-3xl font-medium mb-3">
              Something interrupted your view
            </h1>
            <p className="text-sm text-[#ABA8A0] leading-relaxed mb-6">
              Please refresh the page to return smoothly to the boutique.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-6 py-2.5 bg-[#D4AF37] text-[#070709] text-xs font-semibold tracking-[0.14em] uppercase hover:bg-[#E8CF87] transition-colors cursor-pointer"
            >
              Reload Boutique
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
