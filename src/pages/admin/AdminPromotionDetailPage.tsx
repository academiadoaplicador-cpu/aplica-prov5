import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Pause, Play, Save, Trash2 } from 'lucide-react';
import { promotionService } from '../../services/promotionService';
import { Promotion } from '../../types';
import { ROUTES } from '../../routes/paths';
import { Alert, Badge, Button, PageHeader, Skeleton, useConfirm } from '../../components/ui';
import PromotionForm, {
  promotionPeriodLabel,
  promotionStatus,
  promotionFormValuesFromPromotion,
  promotionPayloadFromValues,
  validatePromotionForm,
  type PromotionFormValues,
} from './PromotionForm';

export default function AdminPromotionDetailPage() {
  const { promotionId } = useParams<{ promotionId: string }>();
  const navigate = useNavigate();
  const [promotion, setPromotion] = useState<Promotion | null>(null);
  const [values, setValues] = useState<PromotionFormValues | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const { confirm, dialog } = useConfirm();

  useEffect(() => {
    if (!promotionId) return;
    promotionService
      .getPromotion(promotionId)
      .then((p) => {
        setPromotion(p);
        setValues(promotionFormValuesFromPromotion(p));
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Erro ao carregar'));
  }, [promotionId]);

  const handleSave = async () => {
    if (!promotionId || !values) return;
    setError(null);
    setSaveMsg(null);

    const validationError = validatePromotionForm(values);
    if (validationError) {
      setError(validationError);
      return;
    }

    setSaving(true);
    try {
      const updated = await promotionService.updatePromotion(
        promotionId,
        promotionPayloadFromValues(values),
      );
      setPromotion(updated);
      setValues(promotionFormValuesFromPromotion(updated));
      setSaveMsg('Alterações salvas.');
      setTimeout(() => setSaveMsg(null), 3000);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao salvar');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async () => {
    if (!promotionId || !promotion) return;
    try {
      const updated = await promotionService.setPromotionActive(promotionId, !promotion.isActive);
      setPromotion(updated);
      setValues((prev) => (prev ? { ...prev, isActive: updated.isActive } : prev));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao alterar status');
    }
  };

  const handleDelete = async () => {
    if (!promotionId) return;
    const confirmed = await confirm({
      title: 'Excluir promoção?',
      description: (
        <>
          A promoção <strong className="text-slate-200">{promotion?.title}</strong> será excluída
          permanentemente. Essa ação não pode ser desfeita.
        </>
      ),
      confirmLabel: 'Excluir promoção',
      tone: 'danger',
    });
    if (!confirmed) return;
    setDeleting(true);
    try {
      await promotionService.deletePromotion(promotionId);
      navigate(ROUTES.admin.promotions);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao excluir');
      setDeleting(false);
    }
  };

  const backLink = (
    <Link
      to={ROUTES.admin.promotions}
      className="inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-white transition-colors"
    >
      <ArrowLeft size={16} />
      Promoções
    </Link>
  );

  if (!promotion || !values) {
    if (error) {
      return (
        <div className="w-full max-w-4xl space-y-6">
          {backLink}
          <Alert tone="danger" title="Não foi possível abrir a promoção">
            {error}
          </Alert>
        </div>
      );
    }
    return (
      <div className="w-full max-w-4xl space-y-6">
        {backLink}
        <div className="space-y-3">
          <Skeleton className="h-8 w-72 max-w-full" />
          <Skeleton className="h-4 w-48" />
        </div>
        <Skeleton className="h-64 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  const status = promotionStatus(promotion);

  const saveButton = (
    <Button variant="primary" icon={<Save />} loading={saving} onClick={() => void handleSave()}>
      {saving ? 'Salvando…' : 'Salvar alterações'}
    </Button>
  );

  return (
    <div className="w-full max-w-4xl space-y-6">
      <PageHeader
        eyebrow={backLink}
        title={
          <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="break-words">{promotion.title}</span>
            <Badge tone={status.tone} dot size="md">
              {status.label}
            </Badge>
          </span>
        }
        description={`Exibição: ${promotionPeriodLabel(promotion)}`}
        actions={
          <>
            <Button
              variant="secondary"
              icon={promotion.isActive ? <Pause /> : <Play />}
              onClick={() => void handleToggleActive()}
            >
              {promotion.isActive ? 'Desativar' : 'Ativar'}
            </Button>
            {saveButton}
          </>
        }
      />

      {error && <Alert tone="danger">{error}</Alert>}
      {saveMsg && <Alert tone="success">{saveMsg}</Alert>}

      <PromotionForm values={values} onChange={setValues} />

      <div className="flex flex-col-reverse gap-3 rounded-xl border border-slate-800 bg-slate-900/50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <Button variant="danger" icon={<Trash2 />} loading={deleting} onClick={() => void handleDelete()}>
          {deleting ? 'Excluindo…' : 'Excluir promoção'}
        </Button>
        {saveButton}
      </div>

      {dialog}
    </div>
  );
}
