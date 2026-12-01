import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RotateCw } from 'lucide-react';
import Button from '../components/ui/Button';

interface Props {
  children: ReactNode;
  /** Mudou (outra tela): tenta renderizar de novo. */
  resetKey?: string;
  /** Ocupa a tela toda (fora dos layouts). */
  fullScreen?: boolean;
}

interface State {
  error: Error | null;
  resetKey?: string;
}

/**
 * Se uma tela não carregar (chunk que sumiu após deploy, rede caiu) ou quebrar
 * ao renderizar, mostra um aviso com "Recarregar" em vez da página em branco.
 */
export default class RouteErrorBoundary extends Component<Props, State> {
  state: State = { error: null, resetKey: this.props.resetKey };

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error };
  }

  static getDerivedStateFromProps(props: Props, state: State): Partial<State> | null {
    if (props.resetKey !== state.resetKey) return { error: null, resetKey: props.resetKey };
    return null;
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Falha ao exibir a tela', error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <div
        role="alert"
        className={
          this.props.fullScreen
            ? 'min-h-screen bg-slate-950 flex items-center justify-center px-6'
            : 'flex items-center justify-center px-6 py-16'
        }
      >
        <div className="max-w-sm text-center">
          <p className="text-sm font-semibold text-white">Não foi possível abrir esta tela</p>
          <p className="mt-1 text-sm text-slate-400 leading-relaxed">
            Verifique a conexão. Se o sistema acabou de ser atualizado, recarregar resolve.
          </p>
          <Button variant="primary" icon={<RotateCw />} onClick={() => window.location.reload()} className="mt-5">
            Recarregar
          </Button>
        </div>
      </div>
    );
  }
}
