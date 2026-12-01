import { useRef, useState } from 'react';
import { CalendarRange, Image as ImageIcon, ImagePlus, Loader2, RefreshCw, Type, X } from 'lucide-react';
import { Promotion, PromotionInput } from '../../types';
import { compressImageFile } from '../../lib/compressImage';
import { cn } from '../../lib/utils';
import {
  Alert,
  Card,
  CardBody,
  CardHeader,
  Field,
  hintClass,
  Input,
  labelClass,
  Textarea,
  type Tone,
} from '../../components/ui';
import { ToggleField } from '../../components/admin/supplierAdminUi';

export interface PromotionFormValues {
  title: string;
  description: string;
  ctaLabel: string;
  ctaUrl: string;
  bannerDesktopUrl: string;
  bannerMobileUrl: string;
  startsAt: string;
  endsAt: string;
  isActive: boolean;
}

export function emptyPromotionFormValues(): PromotionFormValues {
  return {
    title: '',
    description: '',
    ctaLabel: '',
    ctaUrl: '',
    bannerDesktopUrl: '',
    bannerMobileUrl: '',
    startsAt: '',
    endsAt: '',
    isActive: true,
  };
}

function isoToDateInput(iso?: string): string {
  if (!iso) return '';
  return iso.slice(0, 10);
}

export function promotionFormValuesFromPromotion(promotion: Promotion): PromotionFormValues {
  return {
    title: promotion.title,
    description: promotion.description ?? '',
    ctaLabel: promotion.ctaLabel ?? '',
    ctaUrl: promotion.ctaUrl ?? '',
    bannerDesktopUrl: promotion.bannerDesktopUrl,
    bannerMobileUrl: promotion.bannerMobileUrl,
    startsAt: isoToDateInput(promotion.startsAt),
    endsAt: isoToDateInput(promotion.endsAt),
    isActive: promotion.isActive,
  };
}

export function validatePromotionForm(values: PromotionFormValues): string | null {
  if (!values.title.trim()) return 'Título é obrigatório';
  if (!values.bannerDesktopUrl) return 'Banner para desktop é obrigatório';
  if (!values.bannerMobileUrl) return 'Banner para celular é obrigatório';
  if (values.ctaUrl.trim()) {
    try {
      new URL(values.ctaUrl.trim());
    } catch {
      return 'Link do botão inválido (use uma URL completa, ex: https://...)';
    }
  }
  if (values.startsAt && values.endsAt && values.endsAt < values.startsAt) {
    return 'Data de término deve ser depois da data de início';
  }
  return null;
}

export function promotionPayloadFromValues(values: PromotionFormValues): PromotionInput {
  return {
    title: values.title.trim(),
    description: values.description.trim() || undefined,
    ctaLabel: values.ctaLabel.trim() || undefined,
    ctaUrl: values.ctaUrl.trim() || undefined,
    bannerDesktopUrl: values.bannerDesktopUrl,
    bannerMobileUrl: values.bannerMobileUrl,
    startsAt: values.startsAt ? new Date(`${values.startsAt}T00:00:00`).toISOString() : null,
    endsAt: values.endsAt ? new Date(`${values.endsAt}T23:59:59`).toISOString() : null,
    isActive: values.isActive,
  };
}

interface PromotionFormProps {
  values: PromotionFormValues;
  onChange: (values: PromotionFormValues) => void;
}

function formatShortDate(iso?: string): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('pt-BR');
}

/** Período de exibição em texto ("Sempre", "01/12/2026 – 31/12/2026", "A partir de …"). */
export function promotionPeriodLabel(promotion: { startsAt?: string; endsAt?: string }): string {
  if (!promotion.startsAt && !promotion.endsAt) return 'Sem data limite';
  if (promotion.startsAt && promotion.endsAt) {
    return `${formatShortDate(promotion.startsAt)} – ${formatShortDate(promotion.endsAt)}`;
  }
  if (promotion.startsAt) return `A partir de ${formatShortDate(promotion.startsAt)}`;
  return `Até ${formatShortDate(promotion.endsAt)}`;
}

/** Situação da promoção para exibição: no ar, agendada, encerrada ou inativa. */
export function promotionStatus(promotion: { isActive: boolean; startsAt?: string; endsAt?: string }): {
  label: string;
  tone: Tone;
} {
  if (!promotion.isActive) return { label: 'Inativa', tone: 'neutral' };
  const now = Date.now();
  if (promotion.startsAt && new Date(promotion.startsAt).getTime() > now) return { label: 'Agendada', tone: 'info' };
  if (promotion.endsAt && new Date(promotion.endsAt).getTime() < now) return { label: 'Encerrada', tone: 'warning' };
  return { label: 'No ar', tone: 'success' };
}

export default function PromotionForm({ values, onChange }: PromotionFormProps) {
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadingField, setUploadingField] = useState<'desktop' | 'mobile' | null>(null);

  const set = <K extends keyof PromotionFormValues>(key: K, value: PromotionFormValues[K]) => {
    onChange({ ...values, [key]: value });
  };

  const handleBannerUpload = async (
    field: 'bannerDesktopUrl' | 'bannerMobileUrl',
    uploadKey: 'desktop' | 'mobile',
    file: File,
    options: { maxWidth: number; maxHeight: number; maxBytes: number },
  ) => {
    setUploadError(null);
    setUploadingField(uploadKey);
    try {
      const compressed = await compressImageFile(file, options);
      set(field, compressed);
    } catch {
      setUploadError('Não foi possível usar esta imagem. Tente um arquivo menor (JPG ou PNG).');
    } finally {
      setUploadingField(null);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader icon={<Type />} title="Conteúdo" />
        <CardBody className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="Título" htmlFor="promo-title" required className="md:col-span-2">
            <Input
              id="promo-title"
              type="text"
              value={values.title}
              onChange={(e) => set('title', e.target.value)}
              placeholder="Ex.: Black Friday — 20% off em envelopamento"
            />
          </Field>

          <Field label="Descrição" htmlFor="promo-description" className="md:col-span-2">
            <Textarea
              id="promo-description"
              value={values.description}
              onChange={(e) => set('description', e.target.value)}
              rows={3}
              placeholder="Texto curto sobre a oferta"
              className="resize-none"
            />
          </Field>

          <Field label="Texto do botão" htmlFor="promo-cta-label" hint="Opcional">
            <Input
              id="promo-cta-label"
              type="text"
              value={values.ctaLabel}
              onChange={(e) => set('ctaLabel', e.target.value)}
              placeholder="Aproveitar oferta"
            />
          </Field>
          <Field label="Link do botão" htmlFor="promo-cta-url" hint="URL completa, começando com https://">
            <Input
              id="promo-cta-url"
              type="url"
              value={values.ctaUrl}
              onChange={(e) => set('ctaUrl', e.target.value)}
              placeholder="https://wa.me/5511999999999"
            />
          </Field>
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          icon={<ImageIcon />}
          title="Banners"
          description="As imagens são comprimidas automaticamente."
        />
        <CardBody className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-6">
            <BannerUploadField
              label="Banner para computador"
              hint="Recomendado 1200×628 px"
              aspectClass="aspect-[1200/628]"
              value={values.bannerDesktopUrl}
              uploading={uploadingField === 'desktop'}
              onUpload={(file) =>
                handleBannerUpload('bannerDesktopUrl', 'desktop', file, {
                  maxWidth: 1200,
                  maxHeight: 628,
                  maxBytes: 220_000,
                })
              }
              onRemove={() => set('bannerDesktopUrl', '')}
            />
            <BannerUploadField
              label="Banner para celular"
              hint="Recomendado 1080×1350 px"
              aspectClass="aspect-[1080/1350] max-h-72 sm:max-h-none mx-auto w-full max-w-[230px] sm:max-w-none"
              value={values.bannerMobileUrl}
              uploading={uploadingField === 'mobile'}
              onUpload={(file) =>
                handleBannerUpload('bannerMobileUrl', 'mobile', file, {
                  maxWidth: 1080,
                  maxHeight: 1350,
                  maxBytes: 180_000,
                })
              }
              onRemove={() => set('bannerMobileUrl', '')}
            />
          </div>

          {uploadError && <Alert tone="danger">{uploadError}</Alert>}
        </CardBody>
      </Card>

      <Card>
        <CardHeader icon={<CalendarRange />} title="Exibição" />
        <CardBody className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Início da exibição" htmlFor="promo-starts">
              <Input
                id="promo-starts"
                type="date"
                value={values.startsAt}
                onChange={(e) => set('startsAt', e.target.value)}
                className="[color-scheme:dark]"
              />
            </Field>
            <Field label="Fim da exibição" htmlFor="promo-ends">
              <Input
                id="promo-ends"
                type="date"
                value={values.endsAt}
                onChange={(e) => set('endsAt', e.target.value)}
                className="[color-scheme:dark]"
              />
            </Field>
          </div>
          <p className="text-xs text-slate-500 -mt-1">Deixe as datas em branco para exibir sem data limite.</p>

          <ToggleField
            checked={values.isActive}
            onChange={(isActive) => set('isActive', isActive)}
            label="Anúncio ativo"
            description="Desligado, o anúncio não aparece mesmo dentro do período."
          />
        </CardBody>
      </Card>
    </div>
  );
}

function BannerUploadField({
  label,
  hint,
  aspectClass,
  value,
  uploading,
  onUpload,
  onRemove,
}: {
  label: string;
  hint: string;
  aspectClass: string;
  value: string;
  uploading: boolean;
  onUpload: (file: File) => void;
  onRemove: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="min-w-0">
      <p className={labelClass}>
        {label}
        <span className="text-red-400 ml-0.5">*</span>
      </p>
      <div
        className={cn(
          'group relative rounded-lg border overflow-hidden bg-slate-950/60',
          aspectClass,
          value ? 'border-slate-800' : 'border-dashed border-slate-700 hover:border-slate-500 transition-colors',
        )}
      >
        {value ? (
          <>
            <img src={value} alt={label} className="absolute inset-0 size-full object-cover" />
            <div className="absolute inset-x-0 top-0 flex justify-end gap-1.5 p-2">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                disabled={uploading}
                className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-slate-950/85 text-xs font-medium text-white hover:bg-slate-900 disabled:opacity-60"
              >
                {uploading ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
                Trocar
              </button>
              <button
                type="button"
                onClick={onRemove}
                aria-label="Remover imagem"
                title="Remover imagem"
                className="grid place-items-center size-8 rounded-lg bg-slate-950/85 text-white hover:bg-red-600"
              >
                <X size={14} />
              </button>
            </div>
          </>
        ) : (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={uploading}
            className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-3 text-center text-slate-400 hover:text-slate-200 disabled:opacity-60"
          >
            <span className="grid place-items-center size-10 rounded-lg bg-slate-800/80 text-slate-300">
              {uploading ? <Loader2 size={18} className="animate-spin" /> : <ImagePlus size={18} />}
            </span>
            <span className="text-sm font-medium">{uploading ? 'Enviando…' : 'Selecionar imagem'}</span>
            <span className="text-xs text-slate-500">JPG ou PNG</span>
          </button>
        )}
      </div>
      <p className={hintClass}>{hint}</p>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onUpload(file);
          e.target.value = '';
        }}
      />
    </div>
  );
}
