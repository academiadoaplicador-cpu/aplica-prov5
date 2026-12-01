import { Save, CheckCircle2 } from 'lucide-react';
import PageHeader from '../ui/PageHeader';
import Button from '../ui/Button';

interface SettingsPageHeaderProps {
  title: string;
  description?: string;
  onSave: () => void;
  isSaved: boolean;
  saveLabel?: string;
  savedLabel?: string;
}

export default function SettingsPageHeader({
  title,
  description,
  onSave,
  isSaved,
  saveLabel = 'Salvar alterações',
  savedLabel = 'Salvo com sucesso',
}: SettingsPageHeaderProps) {
  return (
    <PageHeader
      title={title}
      description={description}
      actions={
        <Button
          variant={isSaved ? 'success' : 'primary'}
          onClick={onSave}
          icon={isSaved ? <CheckCircle2 /> : <Save />}
        >
          {isSaved ? savedLabel : saveLabel}
        </Button>
      }
    />
  );
}
