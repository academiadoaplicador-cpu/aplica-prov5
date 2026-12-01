import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  FileText,
  DollarSign,
  TrendingUp,
  Package,
  Car,
  Refrigerator,
  ChevronRight,
  UserPlus,
  Percent,
  Truck,
  Home,
} from 'lucide-react';
import { adminService } from '../../services/adminService';
import { AdminStats } from '../../types';
import { ROUTES } from '../../routes/paths';
import { formatCurrency } from '../../lib/utils';
import { Alert, Badge, Card, CardBody, CardHeader, SectionLabel, Skeleton, StatCard, type Tone } from '../../components/ui';

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    adminService
      .getStats()
      .then(setStats)
      .catch((e) => setError(e instanceof Error ? e.message : 'Erro ao carregar'));
  }, []);

  if (error) {
    return (
      <Alert tone="danger" title="Não foi possível carregar os indicadores">
        {error}
      </Alert>
    );
  }

  if (!stats) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Skeleton key={i} className="h-[118px] rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-48 rounded-xl" />
      </div>
    );
  }

  const kpiCards: { label: string; value: string; sub: string; icon: ReactNode; tone: Tone }[] = [
    {
      label: 'Aplicadores ativos',
      value: String(stats.totalApplicants),
      sub:
        stats.inactiveApplicants > 0
          ? `${stats.inactiveApplicants} desativado(s) · +${stats.newApplicantsThisMonth} no mês`
          : `+${stats.newApplicantsThisMonth} este mês`,
      icon: <Users />,
      tone: 'brand',
    },
    {
      label: 'Ativos nos últimos 30 dias',
      value: String(stats.activeApplicantsLast30Days),
      sub: 'Com orçamento recente',
      icon: <UserPlus />,
      tone: 'brand',
    },
    {
      label: 'GMV (finalizados)',
      value: formatCurrency(stats.gmvFinalized),
      sub: `${stats.finalizedBudgets} orçamentos finalizados`,
      icon: <DollarSign />,
      tone: 'success',
    },
    {
      label: 'Lucro agregado',
      value: formatCurrency(stats.profitFinalized),
      sub: 'Soma dos orçamentos finalizados',
      icon: <TrendingUp />,
      tone: 'success',
    },
    {
      label: 'Orçamentos',
      value: String(stats.totalBudgets),
      sub: `${stats.pendingBudgets} pendentes`,
      icon: <FileText />,
      tone: 'neutral',
    },
    {
      label: 'Conversão',
      value: `${(stats.conversionRate * 100).toFixed(0)}%`,
      sub: 'Finalizados sobre o total',
      icon: <Percent />,
      tone: 'neutral',
    },
  ];

  const shortcuts = [
    { label: 'Ver usuários', to: ROUTES.admin.users, icon: Users },
    { label: 'Orçamentos globais', to: ROUTES.admin.budgets, icon: FileText },
    { label: 'Fornecedores', to: ROUTES.admin.suppliers, icon: Truck },
    { label: 'Catálogo de materiais', to: ROUTES.catalog, icon: Package },
  ];

  const inactiveSuppliers =
    stats.totalSuppliers !== undefined && stats.activeSuppliers !== undefined
      ? stats.totalSuppliers - stats.activeSuppliers
      : undefined;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {kpiCards.map((card) => (
          <StatCard
            key={card.label}
            label={card.label}
            value={card.value}
            hint={card.sub}
            icon={card.icon}
            tone={card.tone}
          />
        ))}
      </div>

      <Card>
        <CardHeader icon={<Package />} title="Catálogo global" />
        <CardBody className="p-4 sm:p-5">
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <CatalogStat icon={<Package />} label="Materiais" value={stats.catalog.materialsCount} />
            <CatalogStat
              icon={<Car />}
              label="Veículos"
              value={stats.catalog.vehiclesCount}
              warn={stats.catalog.vehiclesIncomplete}
              warnLabel="incompletos"
            />
            <CatalogStat icon={<Refrigerator />} label="Eletros" value={stats.catalog.appliancesCount} />
            <CatalogStat
              icon={<Truck />}
              label="Fornecedores ativos"
              value={stats.activeSuppliers ?? 0}
              warn={inactiveSuppliers}
              warnLabel="inativos"
            />
            <div className="col-span-2 lg:col-span-1 rounded-lg border border-slate-800 bg-slate-950/60 p-4">
              <p className="text-sm text-slate-400">Orçamentos por tipo</p>
              <div className="mt-3 space-y-2 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-slate-300">
                    <Car size={14} className="text-slate-500" /> Automotivo
                  </span>
                  <span className="font-semibold text-white tabular-nums">
                    {stats.budgetsByType['Automotivo'] ?? 0}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-slate-300">
                    <Home size={14} className="text-slate-500" /> Decorativo
                  </span>
                  <span className="font-semibold text-white tabular-nums">
                    {stats.budgetsByType['Decorativo'] ?? 0}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </CardBody>
      </Card>

      <section>
        <SectionLabel>Atalhos</SectionLabel>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {shortcuts.map(({ label, to, icon: Icon }) => (
            <button
              key={to}
              type="button"
              onClick={() => navigate(to)}
              className="group flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/50 p-4 text-left shadow-(--shadow-card) transition-colors hover:border-slate-700 hover:bg-slate-900/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="grid place-items-center size-9 shrink-0 rounded-lg bg-brand-500/10 text-brand-400">
                  <Icon size={18} />
                </span>
                <span className="min-w-0 block text-sm font-medium text-white">{label}</span>
              </div>
              <ChevronRight size={16} className="text-slate-600 group-hover:text-slate-300 shrink-0 transition-colors" />
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}

function CatalogStat({
  icon,
  label,
  value,
  warn,
  warnLabel,
}: {
  icon: ReactNode;
  label: string;
  value: number;
  warn?: number;
  warnLabel?: string;
}) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-slate-400 truncate">{label}</p>
        <span className="text-slate-500 [&_svg]:size-4 shrink-0">{icon}</span>
      </div>
      <p className="mt-2 text-xl font-semibold text-white tabular-nums">{value}</p>
      {warn !== undefined && warn > 0 ? (
        <Badge tone="warning" className="mt-2">
          {warn} {warnLabel}
        </Badge>
      ) : null}
    </div>
  );
}
