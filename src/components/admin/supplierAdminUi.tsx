import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, LucideIcon } from 'lucide-react';
import { ROUTES } from '../../routes/paths';
import { cn } from '../../lib/utils';
import { Table, TBody, Td, Th, THead, Tr, type Tone } from '../ui';
import type { SupplierPartner } from '../../types';

/** Link "Voltar" das telas internas de fornecedor. */
export function SupplierAdminBackLink() {
  return (
    <Link
      to={ROUTES.admin.suppliers}
      className="inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-white transition-colors"
    >
      <ArrowLeft size={16} />
      Fornecedores
    </Link>
  );
}

/**
 * Cabeçalho de seção dentro de um bloco já com padding (mesmo visual do CardHeader).
 * `accent` é mantido por compatibilidade: o ícone fica sempre neutro.
 */
export function SupplierSectionIntro({
  icon: Icon,
  title,
  description,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  accent?: 'amber' | 'emerald';
}) {
  return (
    <div className="flex items-start gap-3 pb-4 mb-5 border-b border-slate-800/80">
      <span className="mt-0.5 grid place-items-center size-8 shrink-0 rounded-lg bg-slate-800/80 text-slate-300">
        <Icon size={16} />
      </span>
      <div className="min-w-0">
        <h3 className="text-[15px] font-semibold text-white leading-6">{title}</h3>
        {description && <p className="text-sm text-slate-400 mt-0.5 leading-relaxed">{description}</p>}
      </div>
    </div>
  );
}

/** Tom do Badge para a situação cadastral da Receita (ativa = sucesso; outra = atenção). */
export function registrationStatusTone(status: string): Tone {
  const normalized = status.trim().toUpperCase();
  if (normalized === 'ATIVA') return 'success';
  if (normalized) return 'warning';
  return 'neutral';
}

/** Classes de cor (texto/borda/fundo) para a situação cadastral. Prefira `<Badge tone={registrationStatusTone(...)}>`. */
export function registrationStatusClass(status: string): string {
  const normalized = status.trim().toUpperCase();
  if (normalized === 'ATIVA') return 'text-emerald-300 border-emerald-500/25 bg-emerald-500/10';
  if (normalized) return 'text-amber-300 border-amber-500/25 bg-amber-500/10';
  return 'text-slate-300 border-slate-700/60 bg-slate-800/80';
}

/** Linha com interruptor (checkbox estilizado) + título e descrição. */
export function ToggleField({
  checked,
  onChange,
  label,
  description,
  className,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: ReactNode;
  description?: ReactNode;
  className?: string;
}) {
  return (
    <label
      className={cn(
        'flex items-start justify-between gap-4 rounded-lg border border-slate-800 bg-slate-950/40 px-4 py-3 cursor-pointer hover:border-slate-700 transition-colors',
        className,
      )}
    >
      <span className="min-w-0">
        <span className="block text-sm font-medium text-slate-200">{label}</span>
        {description && <span className="block mt-0.5 text-xs text-slate-500 leading-relaxed">{description}</span>}
      </span>
      <span className="relative mt-0.5 inline-flex shrink-0">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="peer sr-only"
        />
        <span
          aria-hidden
          className="h-6 w-11 rounded-full bg-slate-700 transition-colors peer-checked:bg-brand-600 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-500"
        />
        <span
          aria-hidden
          className="absolute left-0.5 top-0.5 size-5 rounded-full bg-white shadow-sm transition-transform peer-checked:translate-x-5"
        />
      </span>
    </label>
  );
}

/** Tabela do quadro societário (vai dentro de um Card, sem borda própria). */
export function SupplierPartnersTable({ partners }: { partners: SupplierPartner[] }) {
  return (
    <div className="overflow-x-auto">
      <Table>
        <THead className="bg-slate-900/40">
          <tr>
            <Th className="pl-5">Nome</Th>
            <Th>Qualificação</Th>
          </tr>
        </THead>
        <TBody>
          {partners.map((partner, index) => (
            <Tr key={`${partner.name}-${index}`}>
              <Td className="pl-5 text-slate-200">{partner.name}</Td>
              <Td className="text-slate-400">{partner.role || '—'}</Td>
            </Tr>
          ))}
        </TBody>
      </Table>
    </div>
  );
}
