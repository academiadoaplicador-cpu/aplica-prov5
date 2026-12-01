import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { overlayClass } from './ui/Dialog';

interface SidePanelProps {
  open: boolean;
  onClose: () => void;
  title: string;
  /** Linha pequena acima do título (ex.: "Novo material", "Editar veículo"). */
  eyebrow?: string;
  /** Botões fixos no rodapé (Cancelar / Salvar). */
  footer?: ReactNode;
  /** Largura no desktop; no celular o painel ocupa a tela toda. */
  size?: 'md' | 'lg';
  children: ReactNode;
}

/**
 * Painel lateral que desliza da direita: padrão dos formulários de cadastro e
 * edição. Fecha com Esc ou clique fora, e trava a rolagem da página por trás.
 */
export default function SidePanel({
  open,
  onClose,
  title,
  eyebrow,
  footer,
  size = 'md',
  children,
}: SidePanelProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  return createPortal(
    <AnimatePresence>
      {open && (
        <>
          <motion.button
            type="button"
            aria-label="Fechar painel"
            tabIndex={-1}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={onClose}
            className={cn(overlayClass, 'z-40 cursor-default')}
          />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 32, stiffness: 340 }}
            className={cn(
              'fixed inset-y-0 right-0 z-50 w-full flex flex-col bg-slate-900 border-l border-slate-800 shadow-(--shadow-pop)',
              size === 'lg' ? 'sm:max-w-2xl' : 'sm:max-w-lg',
            )}
          >
            <header className="shrink-0 flex items-start justify-between gap-4 px-5 pb-4 border-b border-slate-800 pt-[max(1.25rem,env(safe-area-inset-top))]">
              <div className="min-w-0">
                {eyebrow && <p className="text-sm text-slate-400 mb-0.5">{eyebrow}</p>}
                <h2 className="text-lg font-semibold tracking-tight text-white truncate">{title}</h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="-mr-1.5 grid place-items-center size-9 shrink-0 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors focus-visible:outline-2 focus-visible:outline-brand-500"
                aria-label="Fechar"
              >
                <X size={18} />
              </button>
            </header>

            <div className="flex-1 overflow-y-auto px-5 py-5">{children}</div>

            {footer && (
              <footer className="shrink-0 flex flex-col-reverse sm:flex-row sm:justify-end gap-2 px-5 py-4 border-t border-slate-800 bg-slate-950/30 pb-[max(1rem,env(safe-area-inset-bottom))] [&>*]:max-sm:w-full">
                {footer}
              </footer>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>,
    document.body,
  );
}
