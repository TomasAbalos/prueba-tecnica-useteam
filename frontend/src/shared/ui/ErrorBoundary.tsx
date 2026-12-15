import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Button } from './Button';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage:
        error.message || 'Ocurrió un error inesperado en la interfaz.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('UI ErrorBoundary caught an error:', error, info);
  }

  private handleReset = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="bento-card mx-auto my-12 max-w-md rounded-3xl p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--high-bg)] text-[var(--high-fg)]">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <h2 className="editorial-title mt-4 text-base font-bold text-[var(--ink-primary)]">
            Algo salió mal al mostrar esta vista
          </h2>
          <p className="mt-1.5 text-xs text-[var(--ink-secondary)]">
            {this.state.errorMessage}
          </p>
          <div className="mt-5 flex items-center justify-center gap-2">
            <Button variant="secondary" size="sm" onClick={this.handleReset}>
              <RotateCcw className="h-3.5 w-3.5" />
              Reintentar
            </Button>
            <Button
              size="sm"
              onClick={() => {
                window.location.href = '/incidencias';
              }}
            >
              Ir al tablero
            </Button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
