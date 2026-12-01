import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { databaseService } from '../services/databaseService';
import { sortBudgetsByDateDesc } from '../utils/budgetSort';
import { ROUTES } from '../routes/paths';
import { useCalculatorMode } from '../contexts/CalculatorModeContext';
import { Budget, FinancialSettings } from '../types';
import {
  TrendingUp,
  Car,
  Home,
  DollarSign,
  Clock,
  FileText,
  ChevronRight,
  Calculator,
  Receipt,
  BookOpen,
  UserRound,
} from 'lucide-react';
import { formatCurrency, cn } from '../lib/utils';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  PageHeader,
  Skeleton,
  StatCard,
  budgetStatusTone,
} from './ui';

const STATUS_ORDER: Budget['status'][] = [
  'Proposta aguardando aceite',
  'Pendente',
  'Aprovado',
  'Finalizado',
  'Cancelado',
];

const STATUS_BAR: Record<string, string> = {
  success: 'bg-emerald-500',
  warning: 'bg-amber-500',
  danger: 'bg-red-500',
  neutral: 'bg-slate-500',
  brand: 'bg-brand-500',
  info: 'bg-sky-500',
};

export default function DashboardOverview() {
  const { goToCalculator, goToRoute } = useCalculatorMode();
  const navigate = useNavigate();
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [settings, setSettings] = useState<FinancialSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    Promise.all([
      databaseService.getBudgets(),
      databaseService.getFinancialSettings(),
    ])
      .then(([b, s]) => {
        setBudgets(b);
        setSettings(s);
      })
      .catch(() => setLoadError(true))
      .finally(() => setLoading(false));
  }, []);

  const finalizedCount = budgets.filter((b) => b.status === 'Finalizado').length;
  const pendingCount = budgets.filter((b) => b.status === 'Pendente').length;
  const averageTicket =
    budgets.length > 0 ? budgets.reduce((acc, b) => acc + b.totalPrice, 0) / budgets.length : 0;

  // Margem ponderada: soma do lucro / soma do valor (ignora orçamentos sem valor positivo).
  const marginBase = budgets.filter((b) => Number.isFinite(b.totalPrice) && b.totalPrice > 0);
  const marginRevenue = marginBase.reduce((acc, b) => acc + b.totalPrice, 0);
  const marginProfit = marginBase.reduce((acc, b) => acc + (Number.isFinite(b.profit) ? b.profit : 0), 0);
  const averageMarginPercent = marginRevenue > 0 ? (marginProfit / marginRevenue) * 100 : null;

  const stats = [
    {
      label: 'Faturamento',
      value: budgets.reduce((acc, b) => (b.status === 'Finalizado' ? acc + b.totalPrice : acc), 0),
      icon: <DollarSign />,
      tone: 'success' as const,
      sub: `${finalizedCount} ${finalizedCount === 1 ? 'orçamento finalizado' : 'orçamentos finalizados'}`,
    },
    {
      label: 'Lucro estimado',
      value: budgets.reduce((acc, b) => (b.status === 'Finalizado' ? acc + b.profit : acc), 0),
      icon: <TrendingUp />,
      tone: 'brand' as const,
      sub: averageMarginPercent === null ? 'Margem média de —' : 'Margem média de ' + averageMarginPercent.toFixed(0) + '%',
    },
    {
      label: 'Em negociação',
      value: budgets.reduce((acc, b) => (b.status === 'Pendente' ? acc + b.totalPrice : acc), 0),
      icon: <Clock />,
      tone: 'warning' as const,
      sub: `${pendingCount} ${pendingCount === 1 ? 'pendente' : 'pendentes'}`,
    },
    {
      label: 'Ticket médio',
      value: averageTicket,
      icon: <Receipt />,
      tone: 'neutral' as const,
      sub: `${budgets.length} ${budgets.length === 1 ? 'orçamento gerado' : 'orçamentos gerados'}`,
    },
  ];

  const statusBreakdown = STATUS_ORDER.map((status) => ({
    status,
    count: budgets.filter((b) => b.status === status).length,
  }));
  const closedCount = budgets.filter((b) => b.status === 'Aprovado' || b.status === 'Finalizado').length;
  const closeRate = budgets.length > 0 ? Math.round((closedCount / budgets.length) * 100) : 0;

  const recentBudgets = sortBudgetsByDateDesc(budgets).slice(0, 6);
  const openBudget = (id: string) => navigate(ROUTES.orcamento, { state: { openBudgetId: id } });

  return (
    <div className="space-y-6 w-full">
      <PageHeader
        title="Visão geral"
        actions={
          <>
            <Button variant="primary" icon={<Car />} onClick={() => goToCalculator('automotive')}>
              Novo automotivo
            </Button>
            <Button icon={<Home />} onClick={() => goToCalculator('decorative')}>
              Novo decorativo
            </Button>
          </>
        }
      />

      {loadError && (
        <Alert tone="danger" title="Não foi possível carregar seus dados">
          Verifique sua conexão e recarregue a página.
        </Alert>
      )}

      {/* Indicadores */}
      <div className="grid grid-cols-1 min-[480px]:grid-cols-2 xl:grid-cols-4 gap-4">
        {stats.map((stat) =>
          loading ? (
            <div key={stat.label} className="rounded-xl border border-slate-800 bg-slate-900/50 p-5 space-y-4">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-7 w-32" />
              <Skeleton className="h-3 w-28" />
            </div>
          ) : (
            <StatCard
              key={stat.label}
              label={stat.label}
              value={formatCurrency(stat.value)}
              hint={stat.sub}
              icon={stat.icon}
              tone={stat.tone}
            />
          ),
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Orçamentos recentes */}
        <Card className="lg:col-span-2 overflow-hidden">
          <CardHeader
            icon={<FileText />}
            title="Orçamentos recentes"
            actions={
              budgets.length > 0 ? (
                <Button
                  variant="ghost"
                  size="sm"
                  iconRight={<ChevronRight />}
                  onClick={() => goToRoute(ROUTES.orcamento)}
                >
                  Ver todos
                </Button>
              ) : undefined
            }
          />

          {loading ? (
            <ul className="divide-y divide-slate-800/70">
              {Array.from({ length: 4 }).map((_, i) => (
                <li key={i} className="flex items-center gap-3 px-5 py-3.5">
                  <Skeleton className="size-9 rounded-lg" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-40" />
                    <Skeleton className="h-3 w-24" />
                  </div>
                  <Skeleton className="h-4 w-20" />
                </li>
              ))}
            </ul>
          ) : recentBudgets.length > 0 ? (
            <ul className="divide-y divide-slate-800/70">
              {recentBudgets.map((budget) => {
                const isAuto = budget.type === 'Automotivo';
                const project = budget.vehicleModel || budget.applianceModel || 'Projeto personalizado';
                return (
                  <li key={budget.id}>
                    <button
                      type="button"
                      onClick={() => openBudget(budget.id)}
                      className="group w-full flex items-center gap-3 px-5 py-3.5 text-left transition-colors hover:bg-slate-800/30 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-500"
                    >
                      <span
                        className={cn(
                          'grid place-items-center size-9 shrink-0 rounded-lg bg-slate-800/80 [&_svg]:size-4',
                          isAuto ? 'text-brand-400' : 'text-slate-300',
                        )}
                        aria-hidden
                      >
                        {isAuto ? <Car /> : <Home />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium text-white truncate">{budget.customerName}</span>
                        <span className="block text-xs text-slate-500 truncate mt-0.5">
                          {project} · {new Date(budget.date).toLocaleDateString('pt-BR')}
                        </span>
                      </span>
                      <span className="flex flex-col items-end gap-1 shrink-0">
                        <span className="text-sm font-semibold text-slate-200 tabular-nums">
                          {formatCurrency(budget.totalPrice)}
                        </span>
                        <Badge tone={budgetStatusTone(budget.status)} dot className="max-w-[9.5rem] truncate">
                          {budget.status}
                        </Badge>
                      </span>
                      <ChevronRight
                        size={16}
                        className="hidden sm:block shrink-0 text-slate-600 group-hover:text-slate-300 transition-colors"
                        aria-hidden
                      />
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState
              icon={<FileText />}
              title="Nenhum orçamento ainda"
              description="Crie o primeiro na calculadora automotiva ou decorativa. Ele aparece aqui assim que for salvo."
              action={
                <Button variant="primary" icon={<Car />} onClick={() => goToCalculator('automotive')}>
                  Criar orçamento
                </Button>
              }
            />
          )}
        </Card>

        <div className="space-y-6">
          {/* Situação dos orçamentos */}
          <Card>
            <CardHeader title="Situação dos orçamentos" />
            <div className="p-5 space-y-4">
              {loading ? (
                <div className="space-y-3">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <Skeleton key={i} className="h-4 w-full" />
                  ))}
                </div>
              ) : (
                <>
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-sm text-slate-400">Taxa de fechamento</span>
                    <span className="text-lg font-semibold text-white tabular-nums">
                      {budgets.length > 0 ? `${closeRate}%` : '—'}
                    </span>
                  </div>
                  <ul className="space-y-3">
                    {statusBreakdown.map(({ status, count }) => {
                      const pct = budgets.length > 0 ? (count / budgets.length) * 100 : 0;
                      return (
                        <li key={status} className="space-y-1.5">
                          <div className="flex items-center justify-between gap-3 text-sm">
                            <span className="text-slate-300 truncate">{status}</span>
                            <span className="text-slate-400 tabular-nums shrink-0">{count}</span>
                          </div>
                          <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                            <div
                              className={cn('h-full rounded-full', STATUS_BAR[budgetStatusTone(status)])}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                  <p className="text-xs text-slate-500">Fechamento = aprovados e finalizados sobre o total.</p>
                </>
              )}
            </div>
          </Card>

          {/* Atalhos */}
          <Card>
            <CardHeader title="Atalhos" />
            <ul className="p-2">
              {[
                {
                  icon: <Calculator />,
                  title: 'Custos e margem',
                  description: settings
                    ? `Hora técnica de ${formatCurrency(settings.hourlyRate)} · margem de ${settings.profitMarginPercentage}%`
                    : 'Defina hora técnica, margem e impostos',
                  to: ROUTES.costs,
                },
                {
                  icon: <BookOpen />,
                  title: 'Guia técnico',
                  description: 'Checklists e passo a passo de aplicação',
                  to: ROUTES.guiaTecnico,
                },
                {
                  icon: <UserRound />,
                  title: 'Meu perfil',
                  description: 'Sua logo nos PDFs e seus dados de contato',
                  to: ROUTES.profile,
                },
              ].map((item) => (
                <li key={item.title}>
                  <button
                    type="button"
                    onClick={() => goToRoute(item.to)}
                    className="group w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-slate-800/50 focus-visible:outline-2 focus-visible:outline-brand-500"
                  >
                    <span className="grid place-items-center size-9 shrink-0 rounded-lg bg-slate-800/80 text-slate-300 [&_svg]:size-4">
                      {item.icon}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-white">{item.title}</span>
                      <span className="block text-xs text-slate-500 truncate">{item.description}</span>
                    </span>
                    <ChevronRight size={16} className="shrink-0 text-slate-600 group-hover:text-slate-300" />
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
