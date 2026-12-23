import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected error interrupted this page.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Uncaught UI error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#1C120E] p-6 text-[#F3E5C8]">
          <div className="parchment-surface max-w-md w-full p-8 border border-[#D4AF67]/60 shadow-2xl text-center">
            <h2 className="font-display text-3xl font-semibold text-[#2B1B14]">A page slipped loose</h2>
            <p className="text-sm text-[#5C4334] mt-3 leading-relaxed">
              Something went wrong while rendering the library. Please reload to return to your desk.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 px-6 py-2.5 bg-[#39251C] text-[#F3E5C8] text-sm font-medium hover:bg-[#542B40] transition-colors cursor-pointer"
            >
              Reload Library
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
