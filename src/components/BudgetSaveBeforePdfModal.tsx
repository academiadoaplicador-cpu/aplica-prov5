import { useState } from 'react';
import { Save } from 'lucide-react';
import Dialog from './ui/Dialog';
import Button from './ui/Button';

interface BudgetSaveBeforePdfModalProps {
  open: boolean;
  onClose: () => void;
  onSave: () => void | Promise<void>;
  /** Mantido por compatibilidade (o destaque é sempre a cor da marca). */
  accent?: 'indigo' | 'emerald';
}

export default function BudgetSaveBeforePdfModal({ open, onClose, onSave }: BudgetSaveBeforePdfModalProps) {
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="sm"
      title="Salve o orçamento antes do PDF"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} className="max-sm:w-full">
            Agora não
          </Button>
          <Button
            variant="primary"
            icon={<Save />}
            loading={saving}
            onClick={() => void handleSave()}
            className="max-sm:w-full"
          >
            Salvar e gerar PDF
          </Button>
        </>
      }
    >
      <p className="text-sm text-slate-300 leading-relaxed">
        O PDF é gerado a partir do orçamento salvo, para que ele fique registrado no histórico.
      </p>
    </Dialog>
  );
}
