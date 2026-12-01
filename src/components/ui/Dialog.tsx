import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { cn } from '../../lib/utils';

/** Classes para modais existentes que já controlam o próprio overlay. */
export const overlayClass = 'scrim fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm';
export const dialogPanelClass =
  'relative w-full rounded-t-2xl sm:rounded-xl border border-slate-800 bg-slate-900 shadow-(--shadow-pop)';

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

const widths = { sm: 'sm:max-w-sm', md: 'sm:max-w-lg', lg: 'sm:max-w-2xl', xl: 'sm:max-w-4xl' };

/** Modal padrão: bottom-sheet no mobile, centralizado no desktop. Fecha com Esc. */
export default function Dialog({ open, onClose, title, description, children, footer, size = 'md' }: DialogProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
      <div className={cn(overlayClass, 'z-0')} onClick={onClose} aria-hidden />
      <div role="dialog" aria-modal="true" className={cn(dialogPanelClass, widths[size], 'z-10 flex flex-col max-h-[92dvh]')}>
        <div className="flex items-start justify-between gap-4 px-5 pt-5 pb-4 border-b border-slate-800">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-white">{title}</h2>
            {description && <p className="mt-1 text-sm text-slate-400">{description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="-mr-1.5 -mt-1 grid place-items-center size-8 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X size={18} />
          </button>
        </div>
        {children != null && children !== false && <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>}
        {footer && (
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 px-5 py-4 border-t border-slate-800 pb-[max(1rem,env(safe-area-inset-bottom))]">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
