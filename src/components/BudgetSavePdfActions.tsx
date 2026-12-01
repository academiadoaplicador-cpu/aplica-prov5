import { useState } from 'react';
import { CheckCircle2, FileDown, Save } from 'lucide-react';
import Button from './ui/Button';
import { cn } from '../lib/utils';
import BudgetSaveBeforePdfModal from './BudgetSaveBeforePdfModal';

interface BudgetSavePdfActionsProps {
  saveDisabled?: boolean;
  pdfDisabled?: boolean;
  /** Orçamento salvo e sem alterações desde o último save */
  isBudgetSaved?: boolean;
  isSaved?: boolean;
  onSave: () => boolean | void | Promise<boolean | void>;
  onGeneratePDF: () => Promise<void>;
  onSaveBlocked?: () => void;
  onPdfBlocked?: () => void;
  pdfLabel?: string;
  accent?: 'indigo' | 'emerald';
}

/**
 * Ações finais do orçamento. Antes de salvar, "Salvar orçamento" é a ação principal;
 * depois de salvo (e sem alterações), o destaque passa para "Gerar PDF".
 */
export default function BudgetSavePdfActions({
  saveDisabled = false,
  pdfDisabled = false,
  isBudgetSaved = false,
  isSaved = false,
  onSave,
  onGeneratePDF,
  onSaveBlocked,
  onPdfBlocked,
  pdfLabel = 'Gerar PDF',
  accent = 'indigo',
}: BudgetSavePdfActionsProps) {
  const [showSaveFirstModal, setShowSaveFirstModal] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [justGenerated, setJustGenerated] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const savedLabel = isBudgetSaved || isSaved;

  /** Mesmo comportamento do antigo GeneratePdfButton: estado de geração, sucesso e erro. */
  const runPdf = async (generate: () => Promise<void>) => {
    if (isGenerating) return;
    setIsGenerating(true);
    setJustGenerated(false);
    setPdfError(null);
    try {
      await generate();
      setJustGenerated(true);
      setTimeout(() => setJustGenerated(false), 2200);
    } catch (e) {
      setPdfError(e instanceof Error ? e.message : 'Não foi possível gerar o PDF. Tente novamente.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleGeneratePDF = async () => {
    if (!isBudgetSaved) {
      setShowSaveFirstModal(true);
      return;
    }
    await onGeneratePDF();
  };

  const handleSaveFromModal = async () => {
    if (saveDisabled) {
      onSaveBlocked?.();
      return;
    }
    const saved = await onSave();
    if (saved === false) return;
    setShowSaveFirstModal(false);
    await runPdf(onGeneratePDF);
  };

  const handleSaveClick = async () => {
    if (saveDisabled) {
      onSaveBlocked?.();
      return;
    }
    setIsSaving(true);
    try {
      await onSave();
    } finally {
      setIsSaving(false);
    }
  };

  const handlePdfClick = () => {
    if (isGenerating) return;
    if (pdfDisabled) {
      onPdfBlocked?.();
      return;
    }
    if (!isBudgetSaved) {
      // Pede para salvar antes; não mostra "PDF gerado" só por abrir o aviso.
      void handleGeneratePDF();
      return;
    }
    void runPdf(handleGeneratePDF);
  };

  const pdfIsPrimary = savedLabel;

  return (
    <>
      <div className="space-y-2">
        <div className="grid grid-cols-1 gap-2">
          <Button
            variant={pdfIsPrimary ? 'secondary' : 'primary'}
            size="lg"
            fullWidth
            loading={isSaving}
            icon={savedLabel ? <CheckCircle2 className="text-emerald-400" /> : <Save />}
            onClick={() => void handleSaveClick()}
            aria-disabled={saveDisabled || undefined}
            className={cn(saveDisabled && 'opacity-60')}
          >
            {savedLabel ? 'Orçamento salvo' : 'Salvar orçamento'}
          </Button>
          <Button
            variant={pdfIsPrimary ? 'primary' : 'secondary'}
            size="lg"
            fullWidth
            loading={isGenerating}
            icon={justGenerated ? <CheckCircle2 /> : <FileDown />}
            onClick={handlePdfClick}
            aria-disabled={pdfDisabled || undefined}
            className={cn(pdfDisabled && 'opacity-60')}
          >
            {isGenerating ? 'Gerando…' : justGenerated ? 'PDF gerado' : pdfLabel}
          </Button>
        </div>
        {pdfError && (
          <p className="text-xs text-red-400 text-center leading-snug" role="alert">
            {pdfError}
          </p>
        )}
      </div>

      <BudgetSaveBeforePdfModal
        open={showSaveFirstModal}
        onClose={() => setShowSaveFirstModal(false)}
        onSave={handleSaveFromModal}
        accent={accent}
      />
    </>
  );
}
