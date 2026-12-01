import { useCallback, useRef, useState, type ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';
import Button from './Button';
import Dialog from './Dialog';

interface ConfirmOptions {
  title: ReactNode;
  description?: ReactNode;
  /** Texto do botão de confirmar (ex.: "Excluir orçamento"). */
  confirmLabel?: string;
  cancelLabel?: string;
  /** danger: ação destrutiva (botão vermelho). */
  tone?: 'danger' | 'primary';
}

/**
 * Confirmação no visual do sistema, no lugar do `confirm()` do navegador.
 *
 *   const { confirm, dialog } = useConfirm();
 *   if (await confirm({ title: 'Excluir orçamento?', confirmLabel: 'Excluir', tone: 'danger' })) …
 *   return <>{…}{dialog}</>;
 */
export function useConfirm() {
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const resolver = useRef<((value: boolean) => void) | null>(null);

  const close = useCallback((value: boolean) => {
    resolver.current?.(value);
    resolver.current = null;
    setOptions(null);
  }, []);

  const confirm = useCallback((next: ConfirmOptions) => {
    resolver.current?.(false);
    setOptions(next);
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  const dialog = (
    <Dialog
      open={options !== null}
      onClose={() => close(false)}
      size="sm"
      title={
        <span className="flex items-center gap-2">
          {options?.tone !== 'primary' && <AlertTriangle size={18} className="shrink-0 text-red-400" />}
          {options?.title}
        </span>
      }
      description={options?.description}
      footer={
        <>
          <Button variant="secondary" onClick={() => close(false)}>
            {options?.cancelLabel ?? 'Cancelar'}
          </Button>
          <Button
            variant={options?.tone === 'primary' ? 'primary' : 'danger'}
            className={options?.tone === 'primary' ? undefined : 'bg-red-600 text-white border-transparent hover:bg-red-500'}
            onClick={() => close(true)}
            autoFocus
          >
            {options?.confirmLabel ?? 'Confirmar'}
          </Button>
        </>
      }
    />
  );

  return { confirm, dialog };
}
