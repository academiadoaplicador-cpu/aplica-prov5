import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronDown, Download, FileDown, FileSpreadsheet, Upload, PackageOpen } from 'lucide-react';
import { cn } from '../../lib/utils';
import Button from '../ui/Button';
import { Alert, EmptyState } from '../ui/Feedback';

type SettingsBlockVariant = 'entry' | 'registered';

interface SettingsBlockProps {
  title: string;
  description?: string;
  variant?: SettingsBlockVariant;
  count?: number;
  icon?: ReactNode;
  collapsible?: boolean;
  defaultOpen?: boolean;
  children: ReactNode;
}

export default function SettingsBlock({
  title,
  description,
  variant = 'registered',
  count,
  icon,
  collapsible = false,
  defaultOpen = true,
  children,
}: SettingsBlockProps) {
  const [open, setOpen] = useState(defaultOpen);
  const isEntry = variant === 'entry';

  return (
    <div
      className={cn(
        'rounded-xl border bg-slate-900/50 shadow-(--shadow-card) overflow-hidden',
        isEntry ? 'border-brand-500/25' : 'border-slate-800',
      )}
    >
      <div
        className={cn(
          'px-5 py-4 flex items-start gap-3 border-b border-slate-800/80',
          collapsible && 'cursor-pointer hover:bg-slate-800/30 transition-colors',
        )}
        onClick={collapsible ? () => setOpen((v) => !v) : undefined}
        onKeyDown={
          collapsible
            ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setOpen((v) => !v);
                }
              }
            : undefined
        }
        role={collapsible ? 'button' : undefined}
        aria-expanded={collapsible ? open : undefined}
        tabIndex={collapsible ? 0 : undefined}
      >
        {icon && (
          <span
            className={cn(
              'grid place-items-center size-8 shrink-0 rounded-lg [&_svg]:size-4',
              isEntry ? 'bg-brand-500/10 text-brand-400' : 'bg-slate-800/80 text-slate-300',
            )}
          >
            {icon}
          </span>
        )}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h4 className="text-[15px] font-semibold text-white leading-6">{title}</h4>
            {count !== undefined && (
              <span className="min-w-5 h-5 px-1.5 grid place-items-center rounded-full bg-slate-800 text-xs tabular-nums text-slate-300">
                {count}
              </span>
            )}
          </div>
          {description && <p className="text-sm text-slate-400 mt-0.5 leading-relaxed">{description}</p>}
        </div>
        {collapsible && (
          <ChevronDown
            size={18}
            className={cn('text-slate-500 shrink-0 transition-transform mt-1', open && 'rotate-180')}
          />
        )}
      </div>

      {(!collapsible || open) && <div className="p-5 space-y-4">{children}</div>}
    </div>
  );
}

interface ImportFeedbackProps {
  status: string | null;
  errors: string[];
}

/** Resultado da última importação/cadastro: sucesso ou sucesso com avisos. */
export function ImportFeedback({ status, errors }: ImportFeedbackProps) {
  if (!status) return null;

  return (
    <Alert tone={errors.length > 0 ? 'warning' : 'success'}>
      <p>{status}</p>
      {errors.length > 0 && (
        <ul className="mt-1.5 space-y-0.5 text-xs list-disc pl-4 marker:text-amber-400/70">
          {errors.map((err) => (
            <li key={err}>{err}</li>
          ))}
        </ul>
      )}
    </Alert>
  );
}

interface EmptyCatalogProps {
  message: string;
  /** Título curto acima da mensagem. */
  title?: string;
  icon?: ReactNode;
  /** Próxima ação (ex.: botão "Novo material"). */
  action?: ReactNode;
}

export function EmptyCatalog({ message, title = 'Nada cadastrado ainda', icon, action }: EmptyCatalogProps) {
  return (
    <EmptyState
      icon={icon ?? <PackageOpen />}
      title={title}
      description={message}
      action={action}
      className="py-16"
    />
  );
}

interface SpreadsheetActionsProps {
  onDownloadTemplate: () => void;
  onImport: () => void;
  onExport: () => void;
  /** Desabilita a exportação (catálogo vazio). */
  exportDisabled?: boolean;
  /** Lendo a planilha escolhida. */
  importing?: boolean;
  /** Nome do que é exportado, para o texto de apoio ("materiais"). */
  itemLabel?: string;
}

/**
 * Menu "Planilha" do cabeçalho das bases (modelo, importar, exportar), para
 * não encher o topo da página de botões secundários.
 */
export function SpreadsheetActions({
  onDownloadTemplate,
  onImport,
  onExport,
  exportDisabled,
  importing,
  itemLabel = 'registros',
}: SpreadsheetActionsProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const run = (fn: () => void) => () => {
    setOpen(false);
    fn();
  };

  return (
    <div ref={rootRef} className="relative">
      <Button
        variant="secondary"
        icon={<FileSpreadsheet />}
        iconRight={<ChevronDown className={cn('transition-transform', open && 'rotate-180')} />}
        loading={importing}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        fullWidth
      >
        {importing ? 'Lendo planilha…' : 'Planilha'}
      </Button>
      {open && (
        <div
          role="menu"
          className="absolute left-0 sm:left-auto sm:right-0 z-30 mt-2 w-full min-w-72 rounded-xl border border-slate-800 bg-slate-900 p-1.5 shadow-(--shadow-pop)"
        >
          <MenuItem
            icon={<Upload />}
            title="Importar planilha"
            hint="Revise antes de confirmar"
            onClick={run(onImport)}
          />
          <MenuItem
            icon={<FileDown />}
            title="Exportar catálogo"
            hint={`Baixa todos os ${itemLabel} em .xlsx`}
            disabled={exportDisabled}
            onClick={run(onExport)}
          />
          <div className="my-1.5 h-px bg-slate-800" />
          <MenuItem
            icon={<Download />}
            title="Baixar modelo"
            hint="Planilha em branco com as colunas certas"
            onClick={run(onDownloadTemplate)}
          />
        </div>
      )}
    </div>
  );
}

function MenuItem({
  icon,
  title,
  hint,
  disabled,
  onClick,
}: {
  icon: ReactNode;
  title: string;
  hint: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      onClick={onClick}
      className="flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-slate-800/70 focus-visible:bg-slate-800/70 focus-visible:outline-none disabled:opacity-40 disabled:pointer-events-none"
    >
      <span className="mt-0.5 text-slate-400 [&_svg]:size-4">{icon}</span>
      <span className="min-w-0">
        <span className="block text-sm font-medium text-slate-100">{title}</span>
        <span className="block text-xs text-slate-500">{hint}</span>
      </span>
    </button>
  );
}
