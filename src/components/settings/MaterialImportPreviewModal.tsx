import { useMemo } from 'react';
import { formatCurrency } from '../../lib/utils';
import Badge from '../ui/Badge';
import { Material } from '../../types';
import ImportPreviewModalLayout from './ImportPreviewModalLayout';
import { PreviewTh } from './ApplianceImportPreviewModal';
import { materialKey, type MaterialImportResult } from '../../utils/materialImport';
import { formatRollOptionList, getMaterialRollOptions } from '../../utils/materialRoll';

interface MaterialImportPreviewModalProps {
  open: boolean;
  fileName: string;
  preview: MaterialImportResult | null;
  existingMaterials: Material[];
  added: number;
  updated: number;
  loading?: boolean;
  progress?: number;
  progressLabel?: string;
  error?: string | null;
  onConfirm: () => void;
  onClose: () => void;
}

export default function MaterialImportPreviewModal({
  open,
  fileName,
  preview,
  existingMaterials,
  added,
  updated,
  loading = false,
  progress = 0,
  progressLabel,
  error = null,
  onConfirm,
  onClose,
}: MaterialImportPreviewModalProps) {
  const existingKeys = useMemo(
    () => new Set(existingMaterials.map((m) => materialKey(m))),
    [existingMaterials],
  );

  if (!open || !preview) return null;

  return (
    <ImportPreviewModalLayout
      open={open}
      fileName={fileName}
      titleId="material-import-preview-title"
      stats={[
        { label: 'Materiais', value: String(preview.materials.length) },
        { label: 'Ignorados', value: String(preview.skipped) },
        { label: 'Novos', value: String(added), accent: 'emerald' },
        { label: 'Atualizados', value: String(updated), accent: 'indigo' },
      ]}
      isEmpty={preview.materials.length === 0}
      emptyMessage="Nenhum material válido encontrado na planilha."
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
              <PreviewTh>Produto</PreviewTh>
              <PreviewTh>Tipo</PreviewTh>
              <PreviewTh>Cor</PreviewTh>
              <PreviewTh className="text-right">Largura (m)</PreviewTh>
              <PreviewTh className="text-right">Comp. rolo (m)</PreviewTh>
              <PreviewTh className="text-right">R$/m²</PreviewTh>
              <PreviewTh className="text-right">Status</PreviewTh>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {preview.materials.map((item) => {
              const key = materialKey(item);
              const isUpdate = existingKeys.has(key);
              const rollOpts = getMaterialRollOptions(item);
              return (
                <tr key={item.id} className="hover:bg-slate-800/30">
                  <td className="px-3 py-2 text-slate-300 whitespace-nowrap">{item.brand}</td>
                  <td className="px-3 py-2 text-white max-w-[180px] truncate" title={item.name}>
                    {item.name}
                  </td>
                  <td className="px-3 py-2 text-slate-400">{item.type}</td>
                  <td className="px-3 py-2 text-slate-400 max-w-[120px] truncate" title={item.colorTexture}>
                    {item.colorTexture}
                  </td>
                  <td className="px-3 py-2 text-right text-slate-400 tabular-nums whitespace-nowrap">
                    {formatRollOptionList(rollOpts.widths)}
                  </td>
                  <td className="px-3 py-2 text-right text-slate-400 tabular-nums whitespace-nowrap">
                    {formatRollOptionList(rollOpts.lengths)}
                  </td>
                  <td className="px-3 py-2 text-right text-slate-100 tabular-nums whitespace-nowrap">
                    {formatCurrency(item.pricePerM2)}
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
