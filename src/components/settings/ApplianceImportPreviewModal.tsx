import { useMemo, type ReactNode } from 'react';
import { cn } from '../../lib/utils';
import Badge from '../ui/Badge';
import { Appliance } from '../../types';
import ImportPreviewModalLayout from './ImportPreviewModalLayout';
import type { ApplianceImportResult } from '../../utils/applianceImport';

interface ApplianceImportPreviewModalProps {
  open: boolean;
  fileName: string;
  preview: ApplianceImportResult | null;
  existingAppliances: Appliance[];
  added: number;
  updated: number;
  loading?: boolean;
  progress?: number;
  progressLabel?: string;
  error?: string | null;
  onConfirm: () => void;
  onClose: () => void;
}

function applianceKey(make: string, type: string, model: string) {
  return `${make}|${type}|${model}`.toLowerCase();
}

export default function ApplianceImportPreviewModal({
  open,
  fileName,
  preview,
  existingAppliances,
  added,
  updated,
  loading = false,
  progress = 0,
  progressLabel,
  error = null,
  onConfirm,
  onClose,
}: ApplianceImportPreviewModalProps) {
  const existingKeys = useMemo(
    () => new Set(existingAppliances.map((a) => applianceKey(a.make, a.type, a.model))),
    [existingAppliances],
  );

  if (!open || !preview) return null;

  return (
    <ImportPreviewModalLayout
      open={open}
      fileName={fileName}
      titleId="appliance-import-preview-title"
      stats={[
        { label: 'Eletros', value: String(preview.appliances.length) },
        { label: 'Ignorados', value: String(preview.skipped) },
        { label: 'Novos', value: String(added), accent: 'emerald' },
        { label: 'Atualizados', value: String(updated), accent: 'indigo' },
      ]}
      isEmpty={preview.appliances.length === 0}
      emptyMessage="Nenhum eletrodoméstico válido encontrado na planilha."
      loading={loading}
      progress={progress}
      progressLabel={progressLabel}
      error={error}
      errors={preview.errors}
      onConfirm={onConfirm}
      onClose={onClose}
    >
      <div className="rounded-xl border border-slate-800 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="sticky top-0 z-[1] bg-slate-900 shadow-[inset_0_-1px_0_var(--color-slate-800)]">
            <tr>
              <PreviewTh>Marca</PreviewTh>
              <PreviewTh>Tipo</PreviewTh>
              <PreviewTh>Modelo</PreviewTh>
              <PreviewTh className="text-right">Largura (m)</PreviewTh>
              <PreviewTh className="text-right">Altura (m)</PreviewTh>
              <PreviewTh className="text-right">Profund. (m)</PreviewTh>
              <PreviewTh className="text-right">Status</PreviewTh>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {preview.appliances.map((item) => {
              const key = applianceKey(item.make, item.type, item.model);
              const isUpdate = existingKeys.has(key);
              return (
                <tr key={key} className="hover:bg-slate-800/30">
                  <td className="px-3 py-2 text-slate-300">{item.make}</td>
                  <td className="px-3 py-2 text-slate-400">{item.type}</td>
                  <td className="px-3 py-2 text-white">{item.model}</td>
                  <td className="px-3 py-2 text-right text-slate-300 tabular-nums">
                    {item.width.toFixed(2)}
                  </td>
                  <td className="px-3 py-2 text-right text-slate-300 tabular-nums">
                    {item.height.toFixed(2)}
                  </td>
                  <td className="px-3 py-2 text-right text-slate-300 tabular-nums">
                    {item.depth.toFixed(2)}
                  </td>
                  <td className="px-3 py-2 text-right">
                    <Badge tone={isUpdate ? 'brand' : 'success'}>{isUpdate ? 'Atualizar' : 'Novo'}</Badge>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </ImportPreviewModalLayout>
  );
}

/** Cabeçalho das tabelas de pré-visualização (caixa normal, 12px). */
export function PreviewTh({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <th scope="col" className={cn('h-9 px-3 text-xs font-medium text-slate-400 whitespace-nowrap', className)}>
      {children}
    </th>
  );
}
