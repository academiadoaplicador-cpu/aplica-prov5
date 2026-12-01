import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Plus } from 'lucide-react';
import { promotionService } from '../../services/promotionService';
import { ROUTES } from '../../routes/paths';
import { Alert, Button, buttonClass, PageHeader } from '../../components/ui';
import PromotionForm, {
  emptyPromotionFormValues,
  promotionPayloadFromValues,
  validatePromotionForm,
} from './PromotionForm';

export default function AdminCreatePromotionPage() {
  const navigate = useNavigate();
  const [values, setValues] = useState(emptyPromotionFormValues());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    setError(null);
    const validationError = validatePromotionForm(values);
    if (validationError) {
      setError(validationError);
      return;
    }
    setLoading(true);
    try {
      const created = await promotionService.createPromotion(promotionPayloadFromValues(values));
      navigate(ROUTES.admin.promotion(created.id));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao criar promoção');
    } finally {
      setLoading(false);
    }
  };

  const submitButton = (
    <Button variant="primary" icon={<Plus />} loading={loading} onClick={() => void handleSubmit()}>
      {loading ? 'Criando…' : 'Criar promoção'}
    </Button>
  );

  return (
    <div className="w-full max-w-4xl space-y-6">
      <PageHeader
        eyebrow={
          <Link
            to={ROUTES.admin.promotions}
            className="inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-white transition-colors"
          >
            <ArrowLeft size={16} />
            Promoções
          </Link>
        }
        title="Nova promoção"
        description="Anúncio com banner exibido aos aplicadores quando eles entram no sistema."
        actions={submitButton}
      />

      {error && <Alert tone="danger">{error}</Alert>}

      <PromotionForm values={values} onChange={setValues} />

      <div className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900/50 px-5 py-4 sm:flex-row sm:items-center sm:justify-end">
        <div className="flex flex-col-reverse gap-2 sm:flex-row">
          <Link to={ROUTES.admin.promotions} className={buttonClass('ghost')}>
            Cancelar
          </Link>
          {submitButton}
        </div>
      </div>
    </div>
  );
}
