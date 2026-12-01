import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X, FileSpreadsheet } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../lib/utils';
import Button from '../ui/Button';
import { Alert, EmptyState } from '../ui/Feedback';
import { overlayClass, dialogPanelClass } from '../ui/Dialog';
import ImportProgressBar from './ImportProgressBar';

export interface ImportPreviewStat {
  label: string;
  value: string;
  accent?: 'emerald' | 'indigo';
}

interface ImportPreviewModalLayoutProps {
  open: boolean;
  fileName: string;
  titleId: string;
  description?: string;
  stats: ImportPreviewStat[];
  isEmpty: boolean;
  emptyMessage?: string;
  loading?: boolean;
  progress?: number;
  progressLabel?: string;
  error?: string | null;
  errors?: string[];
  warnings?: string[];
  confirmDisabled?: boolean;
  onConfirm: () => void;
  onClose: () => void;
  children: ReactNode;
}

export default function ImportPreviewModalLayout({
  open,
  fileName,
  titleId,
  description,
  stats,
  isEmpty,
  emptyMessage = 'Nenhum registro válido encontrado na planilha.',
  loading = false,
  progress = 0,
  progressLabel,
  error = null,
  errors = [],
  warnings = [],
  confirmDisabled = false,
  onConfirm,
  onClose,
  children,
}: ImportPreviewModalLayoutProps) {
  const hasIssues = errors.length > 0 || warnings.length > 0;
  const issues = [...errors, ...warnings];

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
          <motion.button
            type="button"
            aria-label="Fechar pré-visualização"
            tabIndex={-1}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={loading ? undefined : onClose}
            className={cn(overlayClass, 'z-0 cursor-default')}
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ type: 'spring', damping: 30, stiffness: 340 }}
            className={cn(dialogPanelClass, 'z-10 sm:max-w-4xl flex flex-col max-h-[92dvh] overflow-hidden')}
          >
            <header className="shrink-0 px-5 pt-5 pb-4 border-b border-slate-800 flex items-start justify-between gap-4">
              <div className="flex items-start gap-3 min-w-0">
                <span className="mt-0.5 grid place-items-center size-9 shrink-0 rounded-lg bg-emerald-500/10 text-emerald-400">
                  <FileSpreadsheet size={18} />
                </span>
                <div className="min-w-0">
                  <p className="text-sm text-slate-400">Pré-visualização da importação</p>
                  <h2 id={titleId} className="text-base font-semibold text-white truncate" title={fileName}>
                    {fileName}
                  </h2>
                  {description && <p className="text-sm text-slate-400 mt-1 leading-relaxed">{description}</p>}
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                disabled={loading}
                aria-label="Fechar"
                className="-mr-1.5 -mt-1 grid place-items-center size-8 shrink-0 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-40"
              >
                <X size={18} />
              </button>
            </header>

            <div
              className={cn(
                'shrink-0 px-5 py-4 border-b border-slate-800 grid gap-3',
                stats.length >= 4 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-2 sm:grid-cols-3',
              )}
            >
              {stats.map((stat) => (
                <ImportPreviewStat key={stat.label} {...stat} />
              ))}
            </div>

            {isEmpty ? (
              <div className="flex-1 flex items-center justify-center">
                <EmptyState
                  icon={<FileSpreadsheet />}
                  title={emptyMessage}
                  description="Confira se a planilha segue o modelo (cabeçalho na primeira linha) e tente de novo."
                />
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto min-h-0 px-5 py-4">{children}</div>
            )}

            {(error || hasIssues || loading || progress > 0) && (
              <div className="shrink-0 px-5 py-3 border-t border-slate-800 space-y-3">
                {error && <Alert tone="danger">{error}</Alert>}
                {hasIssues && !error && (
                  <Alert
                    tone="warning"
                    title={`${issues.length} ${issues.length === 1 ? 'aviso' : 'avisos'} na planilha`}
                  >
                    <ul className="mt-1 max-h-24 overflow-y-auto space-y-0.5 text-xs list-disc pl-4 marker:text-amber-400/70">
                      {issues.slice(0, 6).map((msg) => (
                        <li key={msg}>{msg}</li>
                      ))}
                    </ul>
                  </Alert>
                )}
                {(loading || progress > 0) && (
                  <ImportProgressBar
                    progress={progress}
                    label={progressLabel || (loading ? 'Importando…' : 'Processando…')}
                  />
                )}
              </div>
            )}

            <footer className="shrink-0 px-5 py-4 border-t border-slate-800 flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <Button variant="secondary" onClick={onClose} disabled={loading}>
                Cancelar
              </Button>
              <Button
                variant="primary"
                loading={loading}
                disabled={confirmDisabled || isEmpty}
                onClick={onConfirm}
              >
                Confirmar importação
              </Button>
            </footer>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

function ImportPreviewStat({
  label,
  value,
  accent,
}: ImportPreviewStat) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950/50 px-3.5 py-2.5">
      <p className="flex items-center gap-1.5 text-xs font-medium text-slate-400">
        {accent && (
          <span
            className={cn('size-1.5 rounded-full', accent === 'emerald' ? 'bg-emerald-400' : 'bg-brand-400')}
            aria-hidden
          />
        )}
        {label}
      </p>
      <p className="mt-0.5 text-xl font-semibold tabular-nums text-white">{value}</p>
    </div>
  );
}
