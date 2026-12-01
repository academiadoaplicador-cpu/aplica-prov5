import ImportPreviewModalLayout from '../settings/ImportPreviewModalLayout';
import type { SupplierImportPreview } from '../../utils/supplierImport';
import { formatCnpj } from '../../utils/cnpj';

interface SupplierImportPreviewModalProps {
  open: boolean;
  fileName: string;
  preview: SupplierImportPreview | null;
  loading?: boolean;
  progress?: number;
  progressLabel?: string;
  error?: string | null;
  onConfirm: () => void;
  onClose: () => void;
}

export default function SupplierImportPreviewModal({
  open,
  fileName,
  preview,
  loading = false,
  progress = 0,
  progressLabel,
  error = null,
  onConfirm,
  onClose,
}: SupplierImportPreviewModalProps) {
  const validCount = preview?.suppliers.length ?? 0;
  const errorCount = preview?.errors.length ?? 0;
  const skipped = preview?.skipped ?? 0;

  return (
    <ImportPreviewModalLayout
      open={open}
      fileName={fileName}
      titleId="supplier-import-title"
      stats={[
        { label: 'Válidos', value: String(validCount), accent: 'emerald' },
        { label: 'Erros', value: String(errorCount) },
        { label: 'Ignorados', value: String(skipped) },
      ]}
      isEmpty={validCount === 0}
      emptyMessage="Nenhum fornecedor válido na planilha."
      loading={loading}
      progress={progress}
      progressLabel={progressLabel}
      error={error}
      errors={preview?.errors ?? []}
      confirmDisabled={validCount === 0}
      onConfirm={onConfirm}
      onClose={onClose}
    >
      {validCount > 0 && (
        <div className="max-h-56 overflow-auto rounded-lg border border-slate-800">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 bg-slate-900">
              <tr className="border-b border-slate-800">
                <th className="h-9 px-3 text-xs font-medium text-slate-400">Razão social</th>
                <th className="h-9 px-3 text-xs font-medium text-slate-400">CNPJ</th>
                <th className="h-9 px-3 text-xs font-medium text-slate-400 text-right">Contatos</th>
                <th className="h-9 px-3 text-xs font-medium text-slate-400 text-right">Vínculos</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {preview!.suppliers.slice(0, 20).map((s, i) => (
                <tr key={i}>
                  <td className="px-3 py-2 text-slate-200">{s.legalName}</td>
                  <td className="px-3 py-2 text-slate-400 tabular-nums whitespace-nowrap">{formatCnpj(s.cnpj || '')}</td>
                  <td className="px-3 py-2 text-slate-300 tabular-nums text-right">{s.contacts?.length ?? 0}</td>
                  <td className="px-3 py-2 text-slate-300 tabular-nums text-right">{s.productLinks?.length ?? 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {validCount > 20 && (
            <p className="border-t border-slate-800 px-3 py-2 text-xs text-slate-500">
              E mais {validCount - 20} fornecedor(es) que não aparecem nesta prévia.
            </p>
          )}
        </div>
      )}
    </ImportPreviewModalLayout>
  );
}
