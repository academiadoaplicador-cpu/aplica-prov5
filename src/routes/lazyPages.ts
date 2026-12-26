import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import { ROUTES } from './paths';

/**
 * Telas carregadas sob demanda (cada uma vira um chunk próprio no build).
 * `preload()` começa o download antes da tela ser exibida — usado na abertura
 * do app (em paralelo com a checagem da sessão) e para as calculadoras, que
 * são o fluxo principal do aplicador.
 */
export type PreloadablePage<T extends ComponentType<any>> = LazyExoticComponent<T> & {
  preload: () => Promise<unknown>;
};

function lazyPage<T extends ComponentType<any>>(loader: () => Promise<{ default: T }>): PreloadablePage<T> {
  type Module = { default: T };
  let pending: Promise<Module> | null = null;
  let loaded: Module | null = null;
  const load = () => {
    pending ??= loader().then(
      (module) => (loaded = module),
      (error) => {
        // Falhou (rede, deploy novo): a próxima tentativa baixa de novo.
        pending = null;
        throw error;
      },
    );
    return pending;
  };
  // Já baixado (preload): entrega na hora. O React chama `.then` e, com a
  // resposta síncrona, desenha a tela sem suspender — senão mostraria o
  // fallback e seguraria a tela nova por ~300 ms (throttle do Suspense).
  const page = lazy(() =>
    loaded ? ({ then: (resolve: (m: Module) => void) => resolve(loaded!) } as unknown as Promise<Module>) : load(),
  ) as PreloadablePage<T>;
  page.preload = () => load().catch(() => undefined);
  return page;
}

// Entrada / autenticação
export const ChooseRolePage = lazyPage(() => import('../pages/ChooseRolePage'));
export const AuthPage = lazyPage(() => import('../components/AuthPage'));
export const ClientAuthPage = lazyPage(() => import('../pages/cliente/ClientAuthPage'));
export const ForgotPasswordPage = lazyPage(() => import('../pages/ForgotPasswordPage'));
export const ResetPasswordPage = lazyPage(() => import('../pages/ResetPasswordPage'));

// Layouts
export const AppLayout = lazyPage(() => import('../components/layout/AppLayout'));
export const AdminLayout = lazyPage(() => import('../components/layout/AdminLayout'));
export const ClientLayout = lazyPage(() => import('../components/layout/ClientLayout'));
export const SupplierLayout = lazyPage(() => import('../components/layout/SupplierLayout'));

// Área do aplicador
export const DashboardOverview = lazyPage(() => import('../components/DashboardOverview'));
export const CostsOverview = lazyPage(() => import('../components/CostsOverview'));
export const BudgetHistory = lazyPage(() => import('../components/BudgetHistory'));
export const ProfileView = lazyPage(() => import('../components/ProfileView'));
export const GuiaTecnicoPage = lazyPage(() => import('../pages/GuiaTecnicoPage'));
export const RegionRequestsPage = lazyPage(() => import('../pages/RegionRequestsPage'));
export const AutomotiveCalculator = lazyPage(() => import('../components/AutomotiveCalculator'));
export const DecorativeCalculator = lazyPage(() => import('../components/DecorativeCalculator'));

// Catálogo e bases (admin)
export const CatalogPage = lazyPage(() => import('../pages/CatalogPage'));
export const AppliancesPage = lazyPage(() => import('../pages/AppliancesPage'));
export const VehiclesPage = lazyPage(() => import('../pages/VehiclesPage'));

// Painel admin
export const AdminDashboard = lazyPage(() => import('../pages/admin/AdminDashboard'));
export const AdminUsersPage = lazyPage(() => import('../pages/admin/AdminUsersPage'));
export const AdminUserDetailPage = lazyPage(() => import('../pages/admin/AdminUserDetailPage'));
export const AdminCreateUserPage = lazyPage(() => import('../pages/admin/AdminCreateUserPage'));
export const AdminBudgetsPage = lazyPage(() => import('../pages/admin/AdminBudgetsPage'));
export const AdminSuppliersPage = lazyPage(() => import('../pages/admin/AdminSuppliersPage'));
export const AdminCreateSupplierPage = lazyPage(() => import('../pages/admin/AdminCreateSupplierPage'));
export const AdminSupplierDetailPage = lazyPage(() => import('../pages/admin/AdminSupplierDetailPage'));
export const AdminPromotionsPage = lazyPage(() => import('../pages/admin/AdminPromotionsPage'));
export const AdminCreatePromotionPage = lazyPage(() => import('../pages/admin/AdminCreatePromotionPage'));
export const AdminPromotionDetailPage = lazyPage(() => import('../pages/admin/AdminPromotionDetailPage'));
export const AdminClientsPage = lazyPage(() => import('../pages/admin/AdminClientsPage'));
export const AdminPricingPage = lazyPage(() => import('../pages/admin/AdminPricingPage'));

// Área do cliente
export const ClientHomePage = lazyPage(() => import('../pages/cliente/ClientHomePage'));
export const ClientOrdersPage = lazyPage(() => import('../pages/cliente/ClientOrdersPage'));
export const ClientNewRequestPage = lazyPage(() => import('../pages/cliente/ClientNewRequestPage'));
export const ClientProfilePage = lazyPage(() => import('../pages/cliente/ClientProfilePage'));

// Área do fornecedor
export const SupplierProfilePage = lazyPage(() => import('../pages/fornecedor/SupplierProfilePage'));

function startsWith(pathname: string, prefix: string) {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/**
 * Baixa o layout e a tela do endereço em que o app abriu, em paralelo com a
 * checagem da sessão — assim o code splitting não vira uma cascata de
 * requisições na primeira carga. Se a sessão levar a outra área, o redirecionamento
 * carrega o que faltar.
 */
export function preloadRoute(pathname: string) {
  const path = pathname.replace(/\/+$/, '') || '/';

  if (startsWith(path, ROUTES.chooseRole)) return void ChooseRolePage.preload();
  if (startsWith(path, ROUTES.login)) {
    // Depois do login a oficina cai no início: já deixa a área encaminhada.
    void AuthPage.preload().then(() => {
      AppLayout.preload();
      DashboardOverview.preload();
    });
    return;
  }
  if (startsWith(path, ROUTES.forgotPassword)) return void ForgotPasswordPage.preload();
  if (startsWith(path, ROUTES.resetPassword)) return void ResetPasswordPage.preload();
  if (startsWith(path, ROUTES.client.login)) return void ClientAuthPage.preload();

  if (startsWith(path, ROUTES.client.home)) {
    ClientLayout.preload();
    if (startsWith(path, ROUTES.client.newRequest)) ClientNewRequestPage.preload();
    else if (startsWith(path, ROUTES.client.orders)) ClientOrdersPage.preload();
    else if (startsWith(path, ROUTES.client.profile)) ClientProfilePage.preload();
    else ClientHomePage.preload();
    return;
  }
  if (startsWith(path, ROUTES.supplier.home)) {
    SupplierLayout.preload();
    SupplierProfilePage.preload();
    return;
  }

  AppLayout.preload();
  if (path === ROUTES.dashboard) DashboardOverview.preload();
  else if (startsWith(path, ROUTES.automotive)) AutomotiveCalculator.preload();
  else if (startsWith(path, ROUTES.decorative)) DecorativeCalculator.preload();
  else if (startsWith(path, ROUTES.orcamento)) BudgetHistory.preload();
  else if (startsWith(path, ROUTES.costs)) CostsOverview.preload();
  else if (startsWith(path, ROUTES.profile)) ProfileView.preload();
  else if (startsWith(path, ROUTES.regionRequests)) RegionRequestsPage.preload();
  else if (startsWith(path, ROUTES.guiaTecnico)) GuiaTecnicoPage.preload();
  else if (startsWith(path, ROUTES.catalog)) CatalogPage.preload();
  else if (startsWith(path, ROUTES.appliancesBase)) AppliancesPage.preload();
  else if (startsWith(path, ROUTES.vehiclesBase)) VehiclesPage.preload();
  else if (startsWith(path, ROUTES.admin.home)) {
    AdminLayout.preload();
    if (path === ROUTES.admin.home) AdminDashboard.preload();
  }
}
