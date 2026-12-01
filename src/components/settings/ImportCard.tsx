import { Upload } from 'lucide-react';
import Button from '../ui/Button';

interface ImportCardProps {
  label: string;
  hint: string;
  columnsHint: string;
  accent: 'indigo' | 'emerald';
  isLoading: boolean;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  onFileSelect: (file: File) => void;
}

export default function ImportCard({
  label,
  hint,
  columnsHint,
  isLoading,
  fileInputRef,
  onFileSelect,
}: ImportCardProps) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-200">{label}</p>
          <p className="text-sm text-slate-400 mt-0.5">{hint}</p>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onFileSelect(file);
          }}
        />
        <Button
          size="sm"
          variant="secondary"
          icon={<Upload />}
          loading={isLoading}
          onClick={() => fileInputRef.current?.click()}
          className="shrink-0"
        >
          Importar planilha
        </Button>
      </div>
      <p className="text-xs text-slate-500 leading-relaxed">{columnsHint}</p>
    </div>
  );
}
