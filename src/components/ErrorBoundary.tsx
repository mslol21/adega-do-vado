import React from 'react';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  resetKey?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const message = error instanceof Error ? error.message : 'Erro inesperado ao renderizar a página.';
    return { hasError: true, errorMessage: message };
  }

  componentDidCatch(error: unknown, info: React.ErrorInfo): void {
    console.error('[ErrorBoundary] Erro capturado na interface:', error, info.componentStack);
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps): void {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, errorMessage: '' });
    }
  }

  private handleReset = (): void => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  private handleGoHome = (): void => {
    this.setState({ hasError: false, errorMessage: '' });
    window.location.assign('/');
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        role="alert"
        className="min-h-screen flex items-center justify-center p-6 text-white"
        style={{ backgroundColor: '#080508' }}
      >
        <div className="max-w-md w-full rounded-3xl border border-[#C9963C]/30 bg-[#100810] p-8 text-center shadow-2xl space-y-5">
          <div className="w-14 h-14 rounded-2xl mx-auto flex items-center justify-center bg-amber-500/10 border border-[#C9963C]/40 text-[#F2BC1B]">
            <AlertTriangle size={28} />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-serif font-bold text-[#F2BC1B]">
              Algo saiu do esperado
            </h1>
            <p className="text-sm text-[#C4B9AB]">
              Ocorreu uma falha temporária ao exibir esta tela. Você pode tentar novamente ou voltar ao início.
            </p>
            {this.state.errorMessage && (
              <p className="text-xs text-[#9B8E7D] font-mono break-words pt-1">
                {this.state.errorMessage}
              </p>
            )}
          </div>
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              type="button"
              onClick={this.handleReset}
              className="flex-1 py-3 px-4 rounded-xl font-bold text-sm text-black flex items-center justify-center gap-2 transition-transform hover:scale-[1.02]"
              style={{ background: 'linear-gradient(135deg, #F2BC1B, #FFD700)' }}
            >
              <RefreshCw size={16} />
              Tentar novamente
            </button>
            <button
              type="button"
              onClick={this.handleGoHome}
              className="flex-1 py-3 px-4 rounded-xl font-bold text-sm border border-[#C9963C]/30 text-[#F2BC1B] hover:bg-white/5 flex items-center justify-center gap-2 transition-colors"
            >
              <Home size={16} />
              Início
            </button>
          </div>
        </div>
      </div>
    );
  }
}
