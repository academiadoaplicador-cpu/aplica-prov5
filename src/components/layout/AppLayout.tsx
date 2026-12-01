import { createContext, useContext, useState, useEffect, useCallback, useMemo, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  Calculator,
  Car,
  CarFront,
  FileText,
  Home,
  Inbox,
  LayoutDashboard,
  Loader2,
  LogOut,
  Megaphone,
  Menu,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Refrigerator,
  Search,
  Shield,
  Truck,
  User as UserIcon,
  X,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Promotion, User } from '../../types';
import { databaseService } from '../../services/databaseService';
import { ROUTES } from '../../routes/paths';
import { cn } from '../../lib/utils';
import PromotionPopup, { alreadyShownToday, markShownToday } from '../PromotionPopup';
import { applicatorService } from '../../services/applicatorService';
import {
  MobileBottomExtrasProvider,
  useMobileBottomExtrasContent,
} from '../../contexts/MobileBottomExtrasContext';
import { CalculatorModeProvider, useCalculatorMode, type CalculatorMode } from '../../contexts/CalculatorModeContext';
import AppMainContent from './AppMainContent';
import ThemeToggle from '../ThemeToggle';

interface AppLayoutProps {
  user: User;
  onLogout: () => void;
}

type MoreMenuEntry = {
  to: string;
  icon: ReactNode;
  label: string;
  searchTerms: string;
  end?: boolean;
};

const MORE_MENU_PREFIXES = [
  ROUTES.regionRequests,
  ROUTES.costs,
  ROUTES.profile,
  ROUTES.catalog,
  ROUTES.appliancesBase,
  ROUTES.vehiclesBase,
  ROUTES.guiaTecnico,
  '/admin',
] as const;

function isMoreMenuRoute(pathname: string): boolean {
  return MORE_MENU_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

function getMobilePageTitle(pathname: string): string {
  if (pathname === ROUTES.dashboard) return 'Início';
  if (pathname.startsWith(ROUTES.costs)) return 'Custos';
  if (pathname.startsWith(ROUTES.automotive)) return 'Novo orçamento';
  if (pathname.startsWith(ROUTES.decorative)) return 'Novo orçamento';
  if (pathname.startsWith(ROUTES.orcamento)) return 'Orçamentos';
  if (pathname.startsWith(ROUTES.profile)) return 'Perfil';
  if (pathname.startsWith(ROUTES.catalog)) return 'Catálogo';
  if (pathname.startsWith(ROUTES.vehiclesBase)) return 'Base de Veículos';
  if (pathname.startsWith(ROUTES.appliancesBase)) return 'Base de Eletros';
  if (pathname.startsWith(ROUTES.guiaTecnico)) return 'Guia Técnico';
  if (pathname.startsWith(ROUTES.regionRequests)) return 'Pedidos';
  if (pathname.startsWith(ROUTES.admin.promotions)) return 'Promoções';
  if (pathname.startsWith('/admin')) return 'Administração';
  return 'Aplica Pro';
}

function getMobilePageSubtitle(pathname: string): string {
  if (pathname.startsWith(ROUTES.automotive)) return 'Automotivo';
  if (pathname.startsWith(ROUTES.decorative)) return 'Decorativo';
  return 'Aplica Pro';
}

function buildMoreMenuItems(user: User): MoreMenuEntry[] {
  const items: MoreMenuEntry[] = [
    {
      to: ROUTES.regionRequests,
      icon: <Inbox size={20} />,
      label: 'Pedidos',
      searchTerms: 'pedidos região marketplace clientes solicitações',
    },
    {
      to: ROUTES.costs,
      icon: <Calculator size={20} />,
      label: 'Custos',
      searchTerms: 'custos parâmetros preço',
    },
    {
      to: ROUTES.guiaTecnico,
      icon: <BookOpen size={20} />,
      label: 'Guia Técnico',
      searchTerms: 'guia técnico envelopamento eletros móveis vidros manual',
    },
  ];

  if (user.isAdmin) {
    items.push(
      {
        to: ROUTES.admin.home,
        icon: <Shield size={20} />,
        label: 'Administração',
        searchTerms: 'admin painel usuários',
        end: true,
      },
      {
        to: ROUTES.admin.promotions,
        icon: <Megaphone size={20} />,
        label: 'Promoções',
        searchTerms: 'promoções anúncios banners popup',
      },
      {
        to: ROUTES.catalog,
        icon: <Package size={20} />,
        label: 'Catálogo Profissional',
        searchTerms: 'catálogo materiais profissional',
      },
      {
        to: ROUTES.vehiclesBase,
        icon: <CarFront size={20} />,
        label: 'Base de Veículos',
        searchTerms: 'veículos carros base automotivo',
      },
      {
        to: ROUTES.appliancesBase,
        icon: <Refrigerator size={20} />,
        label: 'Base de Eletros',
        searchTerms: 'eletrodomésticos geladeira fogão',
      },
      {
        to: ROUTES.admin.suppliers,
        icon: <Truck size={20} />,
        label: 'Fornecedores',
        searchTerms: 'fornecedor whatsapp distribuidor',
      },
    );
  }

  items.push({
    to: ROUTES.profile,
    icon: <UserIcon size={20} />,
    label: 'Perfil',
    searchTerms: 'perfil conta usuário dados',
  });

  return items;
}

export default function AppLayout({ user, onLogout }: AppLayoutProps) {
  return (
    <MobileBottomExtrasProvider>
      <CalculatorModeProvider>
        <AppLayoutShell user={user} onLogout={onLogout} />
      </CalculatorModeProvider>
    </MobileBottomExtrasProvider>
  );
}

const SIDEBAR_STORAGE_KEY = 'aplica:sidebar-recolhida';

/** Barra lateral recolhida (só ícones) no desktop. */
const SidebarCollapsedContext = createContext(false);

function useSidebarCollapsed() {
  return useContext(SidebarCollapsedContext);
}

function AppLayoutShell({ user, onLogout }: AppLayoutProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const toggleSidebar = useCallback(() => {
    setSidebarCollapsed((current) => {
      const next = !current;
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? '1' : '0');
      } catch {
        /* sem localStorage: só não lembra a escolha */
      }
      return next;
    });
  }, []);

  // Atalho Ctrl+B (ou Cmd+B) para recolher/expandir.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        toggleSidebar();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggleSidebar]);

  const bottomExtras = useMobileBottomExtrasContent();
  const { mode: calculatorMode, appPath } = useCalculatorMode();
  const navigate = useNavigate();
  const location = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);
  const [moreSearch, setMoreSearch] = useState('');
  const [activePromotion, setActivePromotion] = useState<Promotion | null>(null);
  const [availability, setAvailability] = useState<boolean | null>(null);
  const [availabilityLoading, setAvailabilityLoading] = useState(false);
  const [openRequestCount, setOpenRequestCount] = useState(0);

  const moreMenuItems = useMemo(() => buildMoreMenuItems(user), [user]);

  useEffect(() => {
    setMoreOpen(false);
    setMoreSearch('');
  }, [appPath]);

  useEffect(() => {
    if (alreadyShownToday(user.id)) return;
    databaseService
      .getActivePromotion()
      .then((promotion) => {
        if (promotion) {
          setActivePromotion(promotion);
          markShownToday(user.id);
        }
      })
      .catch(() => {});
  }, [user.id]);

  const loadSummary = useCallback(() => {
    if (user.isAdmin) return;
    applicatorService
      .getSummary()
      .then((data) => {
        setAvailability(data.isAvailable);
        setOpenRequestCount(data.openRequestCount);
      })
      .catch(() => setAvailability(null));
  }, [user.isAdmin]);

  // Mantém o contador do menu vivo: é o que avisa o aplicador de pedido novo
  // sem ele estar com o mural aberto.
  useEffect(() => {
    loadSummary();
    const interval = setInterval(loadSummary, 45_000);
    const onFocus = () => {
      if (document.visibilityState === 'visible') loadSummary();
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, [loadSummary]);

  const toggleAvailability = async () => {
    if (availability === null) return;
    setAvailabilityLoading(true);
    try {
      const result = await applicatorService.setAvailability(!availability);
      setAvailability(result.isAvailable);
      loadSummary();
    } catch {
      /* mantém o estado anterior; a página do mural mostra o erro em detalhe */
    } finally {
      setAvailabilityLoading(false);
    }
  };

  const handleLogout = async () => {
    await databaseService.logout();
    onLogout();
    navigate(ROUTES.login, { replace: true });
  };

  const closeMore = () => {
    setMoreOpen(false);
    setMoreSearch('');
  };

  const toggleMore = () => {
    setMoreOpen((open) => {
      if (open) setMoreSearch('');
      return !open;
    });
  };

  const normalizedQuery = moreSearch.trim().toLowerCase();
  const filteredMoreItems = useMemo(() => {
    if (!normalizedQuery) return moreMenuItems;
    return moreMenuItems.filter(
      (item) =>
        item.label.toLowerCase().includes(normalizedQuery) ||
        item.searchTerms.toLowerCase().includes(normalizedQuery),
    );
  }, [moreMenuItems, normalizedQuery]);

  return (
    <div className="flex h-[100dvh] max-h-[100dvh] overflow-hidden bg-slate-950 text-slate-200">
      {/* Overlay — mobile "Mais" panel only */}
      <button
        type="button"
        aria-label="Fechar menu"
        tabIndex={moreOpen ? 0 : -1}
        onClick={closeMore}
        className={cn(
          'scrim fixed inset-0 z-30 bg-slate-950/70 backdrop-blur-sm transition-opacity duration-200 lg:hidden',
          moreOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none',
        )}
      />

      {/* Desktop sidebar */}
      <SidebarCollapsedContext.Provider value={sidebarCollapsed}>
      <aside
        className={cn(
          'relative hidden lg:flex shrink-0 flex-col h-full min-h-0 border-r border-slate-800/70 bg-slate-950',
          'transition-[width] duration-200 ease-out motion-reduce:transition-none',
          sidebarCollapsed ? 'w-[72px]' : 'w-64',
        )}
      >
        <button
          type="button"
          onClick={toggleSidebar}
          aria-label={sidebarCollapsed ? 'Expandir menu' : 'Recolher menu'}
          aria-expanded={!sidebarCollapsed}
          title={sidebarCollapsed ? 'Expandir menu (Ctrl+B)' : 'Recolher menu (Ctrl+B)'}
          className="absolute -right-3 top-[22px] z-20 grid size-6 place-items-center rounded-full border border-slate-700 bg-slate-900 text-slate-400 shadow-(--shadow-card) transition-colors hover:border-slate-500 hover:text-white focus-visible:outline-2 focus-visible:outline-brand-500"
        >
          {sidebarCollapsed ? <PanelLeftOpen size={13} /> : <PanelLeftClose size={13} />}
        </button>

        <div className={cn('h-16 flex items-center gap-3 min-w-0 shrink-0 overflow-hidden', sidebarCollapsed ? 'justify-center px-0' : 'px-5')}>
          <img
            src="/login.png"
            alt=""
            aria-hidden
            className="size-8 object-contain shrink-0"
            draggable={false}
          />
          {!sidebarCollapsed && (
            <div className="min-w-0 leading-tight whitespace-nowrap">
              <p className="text-[15px] font-semibold tracking-tight text-white">
                Aplica <span className="text-brand-400">PRO</span>
              </p>
              <p className="text-xs text-slate-500 truncate">Instalação inteligente</p>
            </div>
          )}
        </div>

        <nav className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-3 pt-3 pb-4" aria-label="Menu principal">
          <NavSection label="Visão geral" first>
            <NavItem to={ROUTES.dashboard} icon={<LayoutDashboard />} label="Início" />
            <NavItem to={ROUTES.regionRequests} icon={<Inbox />} label="Pedidos" badge={openRequestCount} />
            <NavItem to={ROUTES.orcamento} icon={<FileText />} label="Orçamentos" />
          </NavSection>

          <NavSection label="Calculadoras">
            <NavCalculatorItem mode="automotive" icon={<Car />} label="Automotivo" />
            <NavCalculatorItem mode="decorative" icon={<Home />} label="Decorativo" />
          </NavSection>

          <NavSection label="Ferramentas">
            <NavItem to={ROUTES.costs} icon={<Calculator />} label="Custos" />
            <NavItem to={ROUTES.guiaTecnico} icon={<BookOpen />} label="Guia técnico" />
          </NavSection>

          {user.isAdmin && (
            <NavSection label="Administração">
              <NavItem to={ROUTES.admin.home} icon={<Shield />} label="Painel admin" />
              <NavItem to={ROUTES.admin.promotions} icon={<Megaphone />} label="Promoções" />
              <NavItem to={ROUTES.catalog} icon={<Package />} label="Catálogo profissional" />
              <NavItem to={ROUTES.vehiclesBase} icon={<CarFront />} label="Base de veículos" />
              <NavItem to={ROUTES.appliancesBase} icon={<Refrigerator />} label="Base de eletros" />
            </NavSection>
          )}
        </nav>

        <div className="shrink-0 border-t border-slate-800/70 p-3 space-y-2">
          {!user.isAdmin && (
            <AvailabilitySwitch
              available={availability}
              loading={availabilityLoading}
              onToggle={() => void toggleAvailability()}
            />
          )}
          <UserMenuCard user={user} onLogout={() => void handleLogout()} />
        </div>
      </aside>
      </SidebarCollapsedContext.Provider>

      <div className="flex flex-1 flex-col min-w-0 min-h-0 overflow-hidden">
        <header className="lg:hidden shrink-0 z-20 flex items-center gap-3 px-4 h-14 box-content pt-[env(safe-area-inset-top)] bg-slate-950/90 backdrop-blur-md border-b border-slate-800/70">
          <img
            src="/login.png"
            alt=""
            aria-hidden
            className="size-7 object-contain shrink-0"
            draggable={false}
          />
          <div className="min-w-0 flex-1 leading-tight">
            <p className="text-[15px] font-semibold text-white truncate">
              {getMobilePageTitle(calculatorMode ? location.pathname : appPath)}
            </p>
            <p className="text-xs text-slate-500 truncate">
              {calculatorMode === 'decorative'
                ? 'Decorativo'
                : calculatorMode === 'automotive'
                  ? 'Automotivo'
                  : getMobilePageSubtitle(location.pathname)}
            </p>
          </div>
          {!user.isAdmin && availability !== null && (
            <span
              className={cn(
                'inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full text-xs font-medium ring-1 ring-inset',
                availability
                  ? 'bg-emerald-500/10 text-emerald-300 ring-emerald-500/25'
                  : 'bg-slate-800/80 text-slate-400 ring-slate-700/60',
              )}
            >
              <span className={cn('size-1.5 rounded-full', availability ? 'bg-emerald-400' : 'bg-slate-500')} />
              {availability ? 'Disponível' : 'Indisponível'}
            </span>
          )}
        </header>

        <main
          className={cn(
            'flex-1 min-h-0 overflow-y-auto overflow-x-hidden',
            bottomExtras
              ? 'pb-[calc(8.75rem+env(safe-area-inset-bottom))]'
              : 'pb-[calc(4.5rem+env(safe-area-inset-bottom))]',
            'lg:pb-0',
          )}
        >
          <div className="mx-auto w-full max-w-[1400px] px-4 py-5 sm:px-6 sm:py-6 lg:px-10 lg:py-8">
            <AppMainContent user={user} />
          </div>
        </main>

        {/* Mobile bottom navigation + expandable "Mais" panel */}
        <div className="lg:hidden fixed inset-x-0 bottom-0 z-40 pb-[env(safe-area-inset-bottom)] bg-slate-950/95 backdrop-blur-md">
          <AnimatePresence>
            {moreOpen && (
              <motion.div
                key="more-panel"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 16 }}
                transition={{ duration: 0.2, ease: 'easeOut' }}
                className="rounded-t-2xl border-t border-x border-slate-800 bg-slate-900 shadow-(--shadow-pop)"
              >
                <div className="flex justify-center pt-2">
                  <span className="h-1 w-10 rounded-full bg-slate-700" aria-hidden />
                </div>
                <div className="px-3 pt-2 pb-2">
                  <label className="sr-only" htmlFor="mobile-nav-search">
                    Buscar no menu
                  </label>
                  <div className="relative">
                    <Search
                      size={16}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none"
                    />
                    <input
                      id="mobile-nav-search"
                      type="search"
                      value={moreSearch}
                      onChange={(e) => setMoreSearch(e.target.value)}
                      placeholder="Buscar no menu…"
                      className="w-full h-10 pl-9 pr-3 rounded-lg bg-slate-950/60 border border-slate-700/80 text-base text-white placeholder:text-slate-500 focus:outline-none focus:border-brand-500 focus:ring-3 focus:ring-brand-500/20"
                    />
                  </div>
                </div>

                {!user.isAdmin && !normalizedQuery && (
                  <div className="px-3 pb-2">
                    <AvailabilitySwitch
                      available={availability}
                      loading={availabilityLoading}
                      onToggle={() => void toggleAvailability()}
                    />
                  </div>
                )}

                <div className="max-h-[min(50vh,380px)] overflow-y-auto px-2 pb-2 space-y-0.5">
                  {filteredMoreItems.length === 0 ? (
                    <p className="px-3 py-6 text-center text-sm text-slate-500">Nenhum item encontrado.</p>
                  ) : (
                    filteredMoreItems.map((item) => (
                      <MorePanelItem
                        key={item.to}
                        to={item.to}
                        icon={item.icon}
                        label={item.label}
                        end={item.end}
                        onNavigate={closeMore}
                        badge={item.to === ROUTES.regionRequests ? openRequestCount : 0}
                      />
                    ))
                  )}

                  {(!normalizedQuery || 'tema claro escuro modo'.includes(normalizedQuery)) && (
                    <ThemeToggle variant="row" className="h-11" />
                  )}

                  {(!normalizedQuery || 'sair logout'.includes(normalizedQuery)) && (
                    <button
                      type="button"
                      onClick={() => void handleLogout()}
                      className="flex items-center gap-3 w-full h-11 px-3 rounded-lg text-sm font-medium text-slate-400 hover:bg-red-500/10 hover:text-red-400 active:bg-red-500/10 transition-colors"
                    >
                      <LogOut size={18} className="shrink-0" />
                      Sair da conta
                    </button>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {bottomExtras}

          <nav className="flex items-stretch border-t border-slate-800/70" aria-label="Navegação principal">
            <BottomNavItem
              to={ROUTES.dashboard}
              icon={<LayoutDashboard />}
              label="Início"
              end
              onClick={closeMore}
            />
            <BottomNavCalculatorItem mode="automotive" icon={<Car />} label="Auto" onClick={closeMore} />
            <BottomNavCalculatorItem mode="decorative" icon={<Home />} label="Deco" onClick={closeMore} />
            <BottomNavItem to={ROUTES.orcamento} icon={<FileText />} label="Orçamentos" onClick={closeMore} />
            <BottomNavMore
              active={isMoreMenuRoute(appPath) || moreOpen}
              expanded={moreOpen}
              onClick={toggleMore}
              badge={openRequestCount}
            />
          </nav>
        </div>
      </div>

      {activePromotion && (
        <PromotionPopup promotion={activePromotion} onClose={() => setActivePromotion(null)} />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Sidebar                                                             */
/* ------------------------------------------------------------------ */

function NavSection({ label, first, children }: { label: string; first?: boolean; children: ReactNode }) {
  const collapsed = useSidebarCollapsed();
  if (collapsed) {
    // Recolhida: um divisor no lugar do nome do grupo.
    return (
      <div role="group" aria-label={label} className={cn(!first && 'mt-3 border-t border-slate-800/70 pt-3')}>
        <div className="space-y-0.5">{children}</div>
      </div>
    );
  }
  return (
    <div className={cn(!first && 'mt-6')}>
      <p className="px-2.5 mb-1.5 text-xs font-medium text-slate-500 whitespace-nowrap">{label}</p>
      <div className="space-y-0.5">{children}</div>
    </div>
  );
}

const sidebarItemClass = (isActive: boolean, collapsed = false) =>
  cn(
    'relative flex items-center gap-3 w-full h-9 rounded-lg text-sm font-medium transition-colors group whitespace-nowrap',
    collapsed ? 'justify-center px-0' : 'px-2.5',
    '[&_svg]:size-[18px] [&_svg]:shrink-0',
    isActive
      ? 'bg-slate-800/70 text-white'
      : 'text-slate-400 hover:bg-slate-900 hover:text-slate-100',
  );

function ActiveBar({ show }: { show: boolean }) {
  if (!show) return null;
  return <span className="absolute -left-3 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-brand-500" aria-hidden />;
}

function NavCountBadge({ count }: { count?: number }) {
  const collapsed = useSidebarCollapsed();
  if (!count) return null;
  if (collapsed) {
    return <span className="absolute top-1 right-2.5 size-2 rounded-full bg-brand-500 ring-2 ring-slate-950" aria-hidden />;
  }
  return (
    <span className="ml-auto shrink-0 min-w-5 h-5 px-1.5 grid place-items-center rounded-full bg-brand-600 text-[11px] font-semibold text-white tabular-nums">
      {count > 99 ? '99+' : count}
    </span>
  );
}

function NavCalculatorItem({
  mode,
  icon,
  label,
}: {
  mode: CalculatorMode;
  icon: ReactNode;
  label: string;
}) {
  const { goToCalculator, isCalculatorActive } = useCalculatorMode();
  const collapsed = useSidebarCollapsed();
  const isActive = isCalculatorActive(mode);

  return (
    <button
      type="button"
      onClick={() => goToCalculator(mode)}
      aria-current={isActive ? 'page' : undefined}
      aria-label={collapsed ? label : undefined}
      title={collapsed ? label : undefined}
      className={sidebarItemClass(isActive, collapsed)}
    >
      <ActiveBar show={isActive} />
      <span className={isActive ? 'text-brand-400' : 'text-slate-500 group-hover:text-slate-300'}>{icon}</span>
      {!collapsed && <span className="truncate">{label}</span>}
    </button>
  );
}

function NavItem({
  to,
  icon,
  label,
  onNavigate,
  end,
  badge,
}: {
  to: string;
  icon: ReactNode;
  label: string;
  onNavigate?: () => void;
  end?: boolean;
  badge?: number;
}) {
  const { goToRoute, isRouteActive } = useCalculatorMode();
  const collapsed = useSidebarCollapsed();
  const isActive = isRouteActive(to, end ?? (to === ROUTES.dashboard || to === ROUTES.admin.home));
  const tooltip = badge ? label + ' (' + badge + ')' : label;

  return (
    <button
      type="button"
      onClick={() => {
        onNavigate?.();
        goToRoute(to);
      }}
      aria-current={isActive ? 'page' : undefined}
      aria-label={collapsed ? tooltip : undefined}
      title={collapsed ? tooltip : undefined}
      className={sidebarItemClass(isActive, collapsed)}
    >
      <ActiveBar show={isActive} />
      <span className={isActive ? 'text-brand-400' : 'text-slate-500 group-hover:text-slate-300'}>{icon}</span>
      {!collapsed && <span className="truncate">{label}</span>}
      <NavCountBadge count={badge} />
    </button>
  );
}

function AvailabilitySwitch({
  available,
  loading,
  onToggle,
}: {
  available: boolean | null;
  loading: boolean;
  onToggle: () => void;
}) {
  const isOn = available === true;
  const collapsed = useSidebarCollapsed();
  if (collapsed) {
    return (
      <button
        type="button"
        role="switch"
        aria-checked={isOn}
        aria-label={available === null ? 'Verificando disponibilidade' : isOn ? 'Disponível' : 'Indisponível'}
        title={isOn ? 'Disponível: recebendo pedidos. Clique para ficar indisponível.' : 'Indisponível. Clique para ficar disponível.'}
        onClick={onToggle}
        disabled={loading || available === null}
        className="mx-auto grid size-10 place-items-center rounded-lg border border-slate-800 bg-slate-900/60 transition-colors hover:border-slate-700 disabled:opacity-60"
      >
        {loading ? (
          <Loader2 size={14} className="animate-spin text-slate-400" />
        ) : (
          <span className={cn('size-2.5 rounded-full', isOn ? 'bg-emerald-400 ring-4 ring-emerald-400/15' : 'bg-slate-500')} />
        )}
      </button>
    );
  }
  return (
    <button
      type="button"
      role="switch"
      aria-checked={isOn}
      onClick={onToggle}
      disabled={loading || available === null}
      className="flex w-full items-center gap-3 rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2.5 text-left transition-colors hover:border-slate-700 disabled:opacity-60"
    >
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2 text-sm font-medium text-white">
          <span className={cn('size-2 rounded-full', isOn ? 'bg-emerald-400' : 'bg-slate-500')} />
          {available === null ? 'Verificando…' : isOn ? 'Disponível' : 'Indisponível'}
        </span>
        <span className="mt-0.5 block text-xs text-slate-500 leading-snug">
          {available === null ? 'Consultando sua disponibilidade' : isOn ? 'Recebendo pedidos da sua cidade' : 'Pedidos novos não chegam'}
        </span>
      </span>
      <span
        className={cn(
          'relative h-5 w-9 shrink-0 rounded-full transition-colors',
          isOn ? 'bg-emerald-500' : 'bg-slate-700',
        )}
        aria-hidden
      >
        {loading ? (
          <Loader2 size={12} className="absolute top-1 left-1/2 -translate-x-1/2 animate-spin text-white" />
        ) : (
          <span
            className={cn(
              'absolute top-0.5 size-4 rounded-full bg-white shadow transition-[left]',
              isOn ? 'left-[18px]' : 'left-0.5',
            )}
          />
        )}
      </span>
    </button>
  );
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'AP';
  return ((parts[0][0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

function UserMenuCard({ user, onLogout }: { user: User; onLogout: () => void }) {
  const { goToRoute, isRouteActive } = useCalculatorMode();
  const collapsed = useSidebarCollapsed();
  const isActive = isRouteActive(ROUTES.profile, false);

  if (collapsed) {
    return (
      <div className="flex flex-col items-center gap-1">
        <button
          type="button"
          onClick={() => goToRoute(ROUTES.profile)}
          title={'Meu perfil · ' + (user.businessName || user.email)}
          aria-label="Meu perfil"
          className={cn('grid size-10 place-items-center rounded-lg transition-colors', isActive ? 'bg-slate-800/70' : 'hover:bg-slate-900')}
        >
          <span className="grid place-items-center size-8 rounded-full bg-gradient-to-br from-brand-500 to-brand-700 text-xs font-semibold text-white">
            {initialsOf(user.businessName || user.email)}
          </span>
        </button>
        <ThemeToggle />
        <button
          type="button"
          onClick={onLogout}
          title="Sair"
          aria-label="Sair da conta"
          className="grid place-items-center size-8 rounded-md text-slate-500 hover:bg-red-500/10 hover:text-red-400 transition-colors"
        >
          <LogOut size={16} />
        </button>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'flex items-center gap-1 rounded-lg p-1 transition-colors',
        isActive ? 'bg-slate-800/70' : 'hover:bg-slate-900',
      )}
    >
      <button
        type="button"
        onClick={() => goToRoute(ROUTES.profile)}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-md px-1.5 py-1 text-left"
        title="Meu perfil"
      >
        <span className="grid place-items-center size-8 shrink-0 rounded-full bg-gradient-to-br from-brand-500 to-brand-700 text-xs font-semibold text-white">
          {initialsOf(user.businessName || user.email)}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium text-white">{user.businessName || 'Minha conta'}</span>
          <span className="block truncate text-xs text-slate-500">{user.email}</span>
        </span>
      </button>
      <ThemeToggle />
      <button
        type="button"
        onClick={onLogout}
        title="Sair"
        aria-label="Sair da conta"
        className="grid place-items-center size-8 shrink-0 rounded-md text-slate-500 hover:bg-red-500/10 hover:text-red-400 transition-colors"
      >
        <LogOut size={16} />
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Mobile                                                              */
/* ------------------------------------------------------------------ */

function MorePanelItem({
  to,
  icon,
  label,
  end,
  onNavigate,
  badge,
}: {
  to: string;
  icon: ReactNode;
  label: string;
  end?: boolean;
  onNavigate: () => void;
  badge?: number;
}) {
  const { goToRoute, isRouteActive } = useCalculatorMode();
  const isActive = isRouteActive(to, end);

  return (
    <button
      type="button"
      onClick={() => {
        onNavigate();
        goToRoute(to);
      }}
      aria-current={isActive ? 'page' : undefined}
      className={cn(
        'flex items-center gap-3 w-full h-11 px-3 rounded-lg text-sm font-medium transition-colors [&_svg]:size-[18px]',
        isActive ? 'bg-slate-800/80 text-white' : 'text-slate-300 active:bg-slate-800/60',
      )}
    >
      <span className={isActive ? 'text-brand-400' : 'text-slate-500 shrink-0'}>{icon}</span>
      <span className="truncate">{label}</span>
      <NavCountBadge count={badge} />
    </button>
  );
}

const bottomItemClass = (isActive: boolean) =>
  cn(
    'relative flex flex-1 flex-col items-center justify-center gap-1 min-h-14 px-1 pt-1.5 pb-1 transition-colors',
    '[&_svg]:size-[22px]',
    isActive ? 'text-brand-400' : 'text-slate-500 active:text-slate-300',
  );

function BottomActiveBar({ show }: { show: boolean }) {
  if (!show) return null;
  return <span className="absolute top-0 left-1/2 -translate-x-1/2 h-0.5 w-8 rounded-b-full bg-brand-500" aria-hidden />;
}

function BottomNavCalculatorItem({
  mode,
  icon,
  label,
  onClick,
}: {
  mode: CalculatorMode;
  icon: ReactNode;
  label: string;
  onClick?: () => void;
}) {
  const { goToCalculator, isCalculatorActive } = useCalculatorMode();
  const isActive = isCalculatorActive(mode);

  return (
    <button
      type="button"
      onClick={() => {
        onClick?.();
        goToCalculator(mode);
      }}
      aria-current={isActive ? 'page' : undefined}
      className={bottomItemClass(isActive)}
    >
      <BottomActiveBar show={isActive} />
      {icon}
      <span className="text-[11px] font-medium leading-none truncate max-w-full px-0.5">{label}</span>
    </button>
  );
}

function BottomNavItem({
  to,
  icon,
  label,
  end,
  onClick,
}: {
  to: string;
  icon: ReactNode;
  label: string;
  end?: boolean;
  onClick?: () => void;
}) {
  const { goToRoute, isRouteActive } = useCalculatorMode();
  const isActive = isRouteActive(to, end ?? to === ROUTES.dashboard);

  return (
    <button
      type="button"
      onClick={() => {
        onClick?.();
        goToRoute(to);
      }}
      aria-current={isActive ? 'page' : undefined}
      className={bottomItemClass(isActive)}
    >
      <BottomActiveBar show={isActive} />
      {icon}
      <span className="text-[11px] font-medium leading-none truncate max-w-full px-0.5">{label}</span>
    </button>
  );
}

function BottomNavMore({
  active,
  expanded,
  onClick,
  badge,
}: {
  active: boolean;
  expanded: boolean;
  onClick: () => void;
  badge?: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={expanded ? 'Fechar menu' : 'Abrir menu completo'}
      aria-expanded={expanded}
      className={bottomItemClass(active)}
    >
      <BottomActiveBar show={active && !expanded} />
      <span className="relative">
        {expanded ? <X /> : <Menu />}
        {badge && !expanded ? (
          <span className="absolute -top-1 -right-1.5 min-w-4 h-4 px-1 grid place-items-center rounded-full bg-brand-600 ring-2 ring-slate-950 text-[10px] font-semibold text-white">
            {badge > 9 ? '9+' : badge}
          </span>
        ) : null}
      </span>
      <span className="text-[11px] font-medium leading-none">Mais</span>
    </button>
  );
}
