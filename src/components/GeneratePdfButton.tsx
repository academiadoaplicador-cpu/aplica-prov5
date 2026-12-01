import { useState } from 'react';
import { FileDown, CheckCircle2, Loader2 } from 'lucide-react';
import { cn } from '../lib/utils';
import { buttonClass } from './ui';

interface GeneratePdfButtonProps {
  onGenerate: () => Promise<void>;
  disabled?: boolean;
  onBlockedClick?: () => void;
  label?: string;
  successLabel?: string;
  className?: string;
  size?: 'md' | 'sm';
}

export default function GeneratePdfButton({
  onGenerate,
  disabled = false,
  onBlockedClick,
  label = 'Gerar PDF',
  successLabel = 'PDF gerado',
  className,
  size = 'md',
}: GeneratePdfButtonProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [justGenerated, setJustGenerated] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleClick = async () => {
    if (isGenerating) return;
    if (disabled) {
      onBlockedClick?.();
      return;
    }
    setIsGenerating(true);
    setJustGenerated(false);
    setError(null);
    try {
      await onGenerate();
      setJustGenerated(true);
      setTimeout(() => setJustGenerated(false), 2200);
    } catch (e) {
      const message =
        e instanceof Error ? e.message : 'Não foi possível gerar o PDF. Tente novamente.';
      setError(message);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className={cn('space-y-2', className)}>
      <button
        type="button"
        disabled={isGenerating}
        aria-busy={isGenerating || undefined}
        aria-disabled={disabled || undefined}
        onClick={handleClick}
        className={cn(
          buttonClass(justGenerated ? 'success' : 'primary', size === 'sm' ? 'md' : 'lg', 'w-full'),
          // "disabled" aqui é visual: o clique ainda chama onBlockedClick para explicar o motivo.
          disabled && !isGenerating && 'opacity-55',
          isGenerating && 'cursor-wait disabled:opacity-80 disabled:cursor-wait',
        )}
      >
        {isGenerating ? (
          <Loader2 className="animate-spin shrink-0" />
        ) : justGenerated ? (
          <CheckCircle2 className="shrink-0" />
        ) : (
          <FileDown className="shrink-0" />
        )}
        <span>{isGenerating ? 'Gerando PDF…' : justGenerated ? successLabel : label}</span>
      </button>
      {error && (
        <p className="text-xs text-red-400 text-center leading-snug px-1" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
