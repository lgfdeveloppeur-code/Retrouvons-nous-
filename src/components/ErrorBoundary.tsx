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
      message: error?.message || 'Une erreur inattendue est survenue.',
    };
  }

  componentDidCatch(error: Error): void {
    console.error('ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E6DFD5] rounded-2xl p-8 text-center">
            <h1 className="font-serif text-3xl text-[#1E1821] mb-3">
              Un moment d’interruption
            </h1>
            <p className="text-sm text-[#6A5F69] leading-relaxed mb-6">
              L’application a rencontré un problème de connexion ou d’affichage. Vos parties sauvegardées restent intactes.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center px-6 py-3 rounded-xl bg-[#7C223D] text-white text-sm font-medium hover:bg-[#641B31] transition-colors"
            >
              Recharger l’application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
