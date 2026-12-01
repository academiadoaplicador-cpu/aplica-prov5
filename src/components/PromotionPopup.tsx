import { ArrowUpRight, Megaphone, X } from 'lucide-react';
import { cn } from '../lib/utils';
import { buttonClass, dialogPanelClass, overlayClass } from './ui';
import { Promotion } from '../types';

const STORAGE_KEY_PREFIX = 'aplica_pro_promotion_shown';

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Chave por usuário — evita que a marca de "já visto hoje" de uma conta
 *  (ex: admin testando) esconda o pop-up de outra conta no mesmo navegador. */
function storageKey(userId: string): string {
  return `${STORAGE_KEY_PREFIX}_${userId}`;
}

export function alreadyShownToday(userId: string): boolean {
  try {
    const raw = localStorage.getItem(storageKey(userId));
    if (!raw) return false;
    const { shownDate } = JSON.parse(raw) as { shownDate?: string };
    return shownDate === todayKey();
  } catch {
    return false;
  }
}

export function markShownToday(userId: string): void {
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify({ shownDate: todayKey() }));
  } catch {
    /* localStorage indisponível (modo privado) — degrada para sempre mostrar */
  }
}

interface PromotionPopupProps {
  promotion: Promotion;
  onClose: () => void;
}

export default function PromotionPopup({ promotion, onClose }: PromotionPopupProps) {
  return (
    <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <button type="button" aria-label="Fechar" className={cn(overlayClass, 'absolute z-auto')} onClick={onClose} />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="promotion-popup-title"
        className={cn(dialogPanelClass, 'sm:max-w-lg overflow-hidden max-h-[min(90dvh,640px)] flex flex-col')}
      >
        <button
          type="button"
          aria-label="Fechar"
          onClick={onClose}
          className="absolute top-3 right-3 z-10 grid place-items-center size-10 sm:size-9 rounded-lg bg-slate-950/70 text-white backdrop-blur-sm ring-1 ring-white/10 hover:bg-slate-950/90 transition-colors"
        >
          <X size={18} />
        </button>

        <img
          src={promotion.bannerDesktopUrl}
          alt={promotion.title}
          className="hidden md:block w-full h-56 object-cover shrink-0 bg-slate-800"
        />
        <img
          src={promotion.bannerMobileUrl}
          alt={promotion.title}
          className="md:hidden w-full h-64 object-cover shrink-0 bg-slate-800"
        />

        <div className="p-5 space-y-4 overflow-y-auto min-h-0 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <div className="space-y-1.5">
            <p className="flex items-center gap-1.5 text-xs font-medium text-brand-400">
              <Megaphone size={14} />
              Promoção
            </p>
            <h3 id="promotion-popup-title" className="text-lg font-semibold text-white leading-snug">
              {promotion.title}
            </h3>
            {promotion.description && (
              <p className="text-sm text-slate-400 leading-relaxed">{promotion.description}</p>
            )}
          </div>
          <div className="flex flex-col-reverse sm:flex-row gap-2">
            <button type="button" onClick={onClose} className={buttonClass('secondary', 'lg', 'sm:flex-1')}>
              Agora não
            </button>
            {promotion.ctaLabel && promotion.ctaUrl && (
              <a
                href={promotion.ctaUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={onClose}
                className={buttonClass('primary', 'lg', 'sm:flex-1')}
              >
                {promotion.ctaLabel}
                <ArrowUpRight />
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
