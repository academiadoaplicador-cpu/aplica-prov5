import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { Users, UserRound, LayoutDashboard, FileText, Truck, Megaphone, Tag, type LucideIcon } from 'lucide-react';
import { ROUTES } from '../../routes/paths';
import { cn } from '../../lib/utils';
import PageHeader from '../ui/PageHeader';

const adminNav: {
  to: string;
  label: string;
  icon: LucideIcon;
  end: boolean;
  title: string;
  description?: string;
}[] = [
  {
    to: ROUTES.admin.home,
    label: 'Visão geral',
    icon: LayoutDashboard,
    end: true,
    title: 'Painel administrativo',
  },
  {
    to: ROUTES.admin.users,
    label: 'Usuários',
    icon: Users,
    end: false,
    title: 'Usuários',
  },
  {
    to: ROUTES.admin.clients,
    label: 'Clientes',
    icon: UserRound,
    end: false,
    title: 'Clientes',
    description: 'Clientes finais que pedem serviços pelo marketplace.',
  },
  {
    to: ROUTES.admin.budgets,
    label: 'Orçamentos',
    icon: FileText,
    end: false,
    title: 'Orçamentos',
  },
  {
    to: ROUTES.admin.pricing,
    label: 'Tabela de preço',
    icon: Tag,
    end: false,
    title: 'Tabela de preço',
  },
  {
    to: ROUTES.admin.suppliers,
    label: 'Fornecedores',
    icon: Truck,
    end: false,
    title: 'Fornecedores',
  },
  {
    to: ROUTES.admin.promotions,
    label: 'Promoções',
    icon: Megaphone,
    end: false,
    title: 'Promoções',
    description: 'Avisos e campanhas exibidos aos aplicadores ao entrar no sistema.',
  },
];

export default function AdminLayout() {
  const location = useLocation();
  const isAdminArea = location.pathname.startsWith('/admin');

  if (!isAdminArea) {
    return <Outlet />;
  }

  const path = location.pathname.replace(/\/+$/, '') || '/';
  const current =
    adminNav.find((item) => (item.end ? path === item.to : path === item.to || path.startsWith(`${item.to}/`))) ??
    adminNav[0];
  // Em telas internas (detalhe, cadastro) a própria página traz o título.
  const isSectionRoot = path === current.to;

  return (
    <div className="space-y-6 w-full pb-8">
      {isSectionRoot && (
        <PageHeader eyebrow="Administração" title={current.title} description={current.description} />
      )}

      <nav
        className="flex items-center gap-1 overflow-x-auto scrollbar-none border-b border-slate-800 -mx-4 px-4 sm:mx-0 sm:px-0"
        aria-label="Navegação administrativa"
      >
        {adminNav.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              cn(
                'relative flex items-center gap-2 h-11 px-3 text-sm font-medium whitespace-nowrap transition-colors shrink-0',
                isActive ? 'text-white' : 'text-slate-400 hover:text-slate-200',
              )
            }
          >
            {({ isActive }) => (
              <>
                <Icon size={16} className={cn('shrink-0', isActive ? 'text-brand-400' : 'text-slate-500')} />
                {label}
                {isActive && <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-brand-500" />}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <Outlet />
    </div>
  );
}
