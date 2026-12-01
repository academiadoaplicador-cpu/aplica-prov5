import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  CalendarClock,
  CalendarRange,
  CalendarX2,
  CirclePause,
  LayoutList,
  Megaphone,
  Pause,
  Play,
  Plus,
  Radio,
  X,
} from 'lucide-react';
import { promotionService } from '../../services/promotionService';
import { Promotion } from '../../types';
import { ROUTES } from '../../routes/paths';
import { cn } from '../../lib/utils';
import { Alert, Badge, Button, buttonClass, Card, EmptyState, Skeleton, Tabs } from '../../components/ui';
import { promotionPeriodLabel, promotionStatus } from './PromotionForm';

/** Abas pela situação que promotionStatus calcula (No ar, Agendada, Encerrada, Inativa). */
type StatusTab = 'todas' | 'no-ar' | 'agendadas' | 'encerradas' | 'inativas';

const STATUS_TABS: { value: StatusTab; label: string; icon: ReactNode; status?: string }[] = [
  { value: 'todas', label: 'Todas', icon: <LayoutList /> },
  { value: 'no-ar', label: 'No ar', icon: <Radio />, status: 'No ar' },
  { value: 'agendadas', label: 'Agendadas', icon: <CalendarClock />, status: 'Agendada' },
  { value: 'encerradas', label: 'Encerradas', icon: <CalendarX2 />, status: 'Encerrada' },
  { value: 'inativas', label: 'Inativas', icon: <CirclePause />, status: 'Inativa' },
];

function matchesStatusTab(promotion: Promotion, tab: StatusTab): boolean {
  const status = STATUS_TABS.find((t) => t.value === tab)?.status;
  return !status || promotionStatus(promotion).label === status;
}

/** Ícone das abas só a partir do tablet: no celular as abas precisam caber. */
function TabIcon({ children }: { children: ReactNode }) {
  return <span className="hidden sm:inline-flex">{children}</span>;
}

export default function AdminPromotionsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const statusParam = searchParams.get('situacao');
  const statusTab: StatusTab = STATUS_TABS.some((t) => t.value === statusParam)
    ? (statusParam as StatusTab)
    : 'todas';
  const setStatusTab = (next: StatusTab) =>
    setSearchParams(next === 'todas' ? {} : { situacao: next }, { replace: true });
  const [items, setItems] = useState<Promotion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await promotionService.getPromotions();
      setItems(result);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao carregar');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const statusCounts = useMemo(
    () =>
      Object.fromEntries(
        STATUS_TABS.map((t) => [t.value, items.filter((p) => matchesStatusTab(p, t.value)).length]),
      ) as Record<StatusTab, number>,
    [items],
  );
  const visibleItems = items.filter((p) => matchesStatusTab(p, statusTab));
  const activeTab = STATUS_TABS.find((t) => t.value === statusTab)!;

  const handleToggleActive = async (promotion: Promotion) => {
    setTogglingId(promotion.id);
    try {
      const updated = await promotionService.setPromotionActive(promotion.id, !promotion.isActive);
      setItems((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao alterar status');
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Situação em abas segmentadas: o menu do admin, logo acima, já usa abas sublinhadas. */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {(loading || items.length > 0) && (
          <Tabs<StatusTab>
            variant="segmented"
            aria-label="Filtrar por situação"
            value={statusTab}
            onChange={setStatusTab}
            className="self-start min-w-0 sm:self-auto"
            items={STATUS_TABS.map((t) => ({
              value: t.value,
              label: t.label,
              icon: <TabIcon>{t.icon}</TabIcon>,
              count: loading ? undefined : statusCounts[t.value],
            }))}
          />
        )}
        <Link to={ROUTES.admin.promotionNew} className={buttonClass('primary', 'md', 'max-sm:w-full sm:ml-auto')}>
          <Plus />
          Nova promoção
        </Link>
      </div>

      {error && <Alert tone="danger">{error}</Alert>}

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <Card key={i} className="overflow-hidden">
              <Skeleton className="aspect-[1200/628] w-full rounded-none" />
              <div className="p-4 space-y-2">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-3 w-1/3" />
              </div>
            </Card>
          ))}
        </div>
      ) : items.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Megaphone />}
            title="Nenhuma promoção cadastrada"
            action={
              <Link to={ROUTES.admin.promotionNew} className={buttonClass('primary')}>
                <Plus />
                Nova promoção
              </Link>
            }
          />
        </Card>
      ) : visibleItems.length === 0 ? (
        <Card>
          <EmptyState
            icon={activeTab.icon}
            title={`Nenhuma promoção ${(activeTab.status ?? '').toLowerCase()}`}
            action={
              <Button icon={<X />} onClick={() => setStatusTab('todas')}>
                Limpar filtros
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {visibleItems.map((p) => {
            const status = promotionStatus(p);
            return (
              <Card
                key={p.id}
                role="link"
                tabIndex={0}
                onClick={() => navigate(ROUTES.admin.promotion(p.id))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') navigate(ROUTES.admin.promotion(p.id));
                }}
                className="group overflow-hidden cursor-pointer transition-colors hover:border-slate-700 focus-visible:outline-2 focus-visible:outline-brand-500"
              >
                <div className="relative aspect-[1200/628] bg-slate-950 border-b border-slate-800">
                  {p.bannerDesktopUrl ? (
                    <img
                      src={p.bannerDesktopUrl}
                      alt=""
                      className={cn(
                        'absolute inset-0 size-full object-cover transition-opacity',
                        status.tone !== 'success' && 'opacity-60',
                      )}
                    />
                  ) : (
                    <div className="absolute inset-0 grid place-items-center text-slate-600">
                      <Megaphone size={22} />
                    </div>
                  )}
                  <div className="absolute left-3 top-3">
                    <Badge tone={status.tone} dot className="bg-slate-950/85">
                      {status.label}
                    </Badge>
                  </div>
                </div>

                <div className="flex items-start justify-between gap-3 p-4">
                  <div className="min-w-0 space-y-1">
                    <p className="font-medium text-white truncate group-hover:text-brand-300 transition-colors">
                      {p.title}
                    </p>
                    <p className="flex items-center gap-1.5 text-xs text-slate-400">
                      <CalendarRange size={13} className="shrink-0 text-slate-500" />
                      {promotionPeriodLabel(p)}
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    loading={togglingId === p.id}
                    icon={p.isActive ? <Pause /> : <Play />}
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleToggleActive(p);
                    }}
                    onKeyDown={(e) => e.stopPropagation()}
                    title={p.isActive ? 'Desativar promoção' : 'Ativar promoção'}
                  >
                    {p.isActive ? 'Desativar' : 'Ativar'}
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
