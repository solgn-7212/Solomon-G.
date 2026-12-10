import React from 'react';
import { BranaBookFrame } from './ManuscriptOrnaments';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('Application ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen brana-desk text-[#1F1915] flex items-center justify-center p-4 sm:p-6">
          <BranaBookFrame className="max-w-lg w-full" spineClassName="w-5 sm:w-6" tickCount={4}>
            <div className="flex-1 p-4 sm:p-6 brana-page">
              <div className="border-2 border-[#8B1E1E]/30 rounded-lg p-5 sm:p-7 bg-[#FFFDF7]/85">
                <p className="text-xs font-bold text-[#8B1E1E] mb-3 tracking-wide">
                  ❖ የስርዓት ማሳሰቢያ ❖
                </p>
                <h1 className="text-xl sm:text-2xl font-bold text-[#0B53A6] mb-3">
                  ያልተጠበቀ ስህተት ተከስቷል
                </h1>
                <p className="text-sm text-[#4A3E31] leading-relaxed mb-5">
                  መረጃ በመጫን ላይ ያልተጠበቀ ችግር ወይም የፈቃድ ስህተት አጋጥሟል። እባክዎ ገጹን ያድሱ ወይም የፈቃድ ሁኔታዎን ያረጋግጡ።
                </p>
                <div className="text-xs font-mono bg-[#FBF4E2] border border-[#D4C29E] rounded-md p-3 mb-6 overflow-x-auto text-[#4A3E31]">
                  {this.state.errorMessage}
                </div>
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="px-5 py-2.5 text-sm font-semibold bg-[#0B53A6] text-white rounded-lg hover:bg-[#09458B] transition-colors cursor-pointer"
                >
                  ገጹን አድስ
                </button>
              </div>
            </div>
          </BranaBookFrame>
        </div>
      );
    }
    return this.props.children;
  }
}
