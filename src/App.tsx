/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Suspense, useState, useEffect, type ReactNode } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import BrandLogo from './components/BrandLogo';
import { databaseService } from './services/databaseService';
import { User } from './types';
import CalculatorRouteAnchor from './components/layout/CalculatorRouteAnchor';
import {
  AdminRoute,
  ClientGuestRoute,
  ClientRoute,
  SupplierRoute,
  GuestRoute,
  homeRouteFor,
  ProtectedRoute,
} from './routes/ProtectedRoute';
import { ROUTES } from './routes/paths';
import RouteFallback from './routes/RouteFallback';
import RouteErrorBoundary from './routes/RouteErrorBoundary';
import {
  AdminBudgetsPage,
  AdminClientsPage,
  AdminCreatePromotionPage,
  AdminCreateSupplierPage,
  AdminCreateUserPage,
  AdminDashboard,
  AdminLayout,
  AdminPricingPage,
  AdminPromotionDetailPage,
  AdminPromotionsPage,
  AdminSupplierDetailPage,
  AdminSuppliersPage,
  AdminUserDetailPage,
  AdminUsersPage,
  AppLayout,
  AppliancesPage,
  AuthPage,
  BudgetHistory,
  CatalogPage,
  ChooseRolePage,
  ClientAuthPage,
  ClientHomePage,
  ClientLayout,
  ClientNewRequestPage,
  ClientOrdersPage,
  ClientProfilePage,
  CostsOverview,
  DashboardOverview,
  ForgotPasswordPage,
  GuiaTecnicoPage,
  preloadRoute,
  ProfileView,
  RegionRequestsPage,
  ResetPasswordPage,
  SupplierLayout,
  SupplierProfilePage,
  VehiclesPage,
} from './routes/lazyPages';

// A checagem da sessão sai já na carga do módulo (antes, só depois do primeiro
// render) e, junto com ela, o download do layout/tela do endereço atual.
const initialSession = databaseService.getUser();
preloadRoute(window.location.pathname);

/** Tela dentro de um layout: só a área do conteúdo espera o download. */
function page(content: ReactNode) {
  return <Suspense fallback={<RouteFallback />}>{content}</Suspense>;
}

function LoadingScreen() {
  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center">
      <div className="flex flex-col items-center gap-5">
        <BrandLogo className="max-h-20 w-auto" />
        <span className="flex items-center gap-2.5 text-sm text-slate-400">
          <span className="size-4 rounded-full border-2 border-slate-700 border-t-brand-500 animate-spin" />
          Carregando…
        </span>
      </div>
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    initialSession
      .then((savedUser) => {
        if (savedUser) setUser(savedUser);
      })
      .finally(() => setIsLoading(false));
  }, []);

  if (isLoading) {
    return <LoadingScreen />;
  }

  return (
    <RouteErrorBoundary fullScreen>
      <Suspense fallback={<LoadingScreen />}>
        <Routes>
          {/* Fora das rotas de visitante: o link do e-mail abre mesmo com sessão ativa. */}
          <Route path={ROUTES.forgotPassword} element={<ForgotPasswordPage />} />
          <Route
            path={ROUTES.resetPassword}
            element={<ResetPasswordPage onPasswordReset={() => setUser(null)} />}
          />

          <Route element={<GuestRoute user={user} />}>
            <Route path={ROUTES.chooseRole} element={<ChooseRolePage />} />
            <Route
              path={ROUTES.login}
              element={
                <AuthPage
                  onLogin={(u) => {
                    setUser(u);
                  }}
                />
              }
            />
          </Route>

          <Route element={<ClientGuestRoute user={user} />}>
            <Route
              path={ROUTES.client.login}
              element={
                <ClientAuthPage
                  onLogin={(u) => {
                    setUser(u);
                  }}
                />
              }
            />
          </Route>

          <Route element={<ClientRoute user={user} />}>
            <Route path="cliente" element={<ClientLayout user={user!} onLogout={() => setUser(null)} />}>
              <Route index element={page(<ClientHomePage />)} />
              <Route path="pedidos" element={page(<ClientOrdersPage />)} />
              <Route path="pedidos/novo" element={page(<ClientNewRequestPage />)} />
              <Route path="perfil" element={page(<ClientProfilePage />)} />
            </Route>
          </Route>

          <Route element={<SupplierRoute user={user} />}>
            <Route
              path="fornecedor"
              element={<SupplierLayout user={user!} onLogout={() => setUser(null)} />}
            >
              <Route index element={page(<SupplierProfilePage />)} />
            </Route>
          </Route>

          <Route element={<ProtectedRoute user={user} />}>
            <Route element={<AppLayout user={user!} onLogout={() => setUser(null)} />}>
              {/* Estas telas são desenhadas por AppMainContent (rota só para casar o endereço). */}
              <Route index element={<DashboardOverview />} />
              <Route path="custos" element={<CostsOverview />} />
              <Route path="automotivo" element={<CalculatorRouteAnchor />} />
              <Route path="decorativo" element={<CalculatorRouteAnchor />} />
              <Route path="orcamento" element={<BudgetHistory />} />
              <Route path="historico" element={<Navigate to={ROUTES.orcamento} replace />} />
              <Route path="guia-tecnico" element={<GuiaTecnicoPage />} />
              <Route path="pedidos-regiao" element={<RegionRequestsPage />} />
              <Route path="perfil" element={<ProfileView user={user!} />} />
              <Route element={<AdminRoute user={user!} />}>
                <Route path="catalogo" element={<CatalogPage />} />
                <Route path="base-eletros" element={<AppliancesPage />} />
                <Route path="base-veiculos" element={<VehiclesPage />} />
                <Route path="configuracoes" element={<Navigate to={ROUTES.catalog} replace />} />
                <Route path="admin" element={<AdminLayout />}>
                  <Route index element={page(<AdminDashboard />)} />
                  <Route path="usuarios" element={page(<AdminUsersPage />)} />
                  <Route path="usuarios/novo" element={page(<AdminCreateUserPage />)} />
                  <Route path="usuarios/:userId" element={page(<AdminUserDetailPage />)} />
                  <Route path="clientes" element={page(<AdminClientsPage />)} />
                  <Route path="tabela-preco" element={page(<AdminPricingPage />)} />
                  <Route path="orcamentos" element={page(<AdminBudgetsPage />)} />
                  <Route path="fornecedores" element={page(<AdminSuppliersPage />)} />
                  <Route path="fornecedores/novo" element={page(<AdminCreateSupplierPage />)} />
                  <Route path="fornecedores/:supplierId" element={page(<AdminSupplierDetailPage />)} />
                  <Route path="promocoes" element={page(<AdminPromotionsPage />)} />
                  <Route path="promocoes/novo" element={page(<AdminCreatePromotionPage />)} />
                  <Route path="promocoes/:promotionId" element={page(<AdminPromotionDetailPage />)} />
                </Route>
              </Route>
            </Route>
          </Route>

          <Route
            path="*"
            element={<Navigate to={user ? homeRouteFor(user) : ROUTES.chooseRole} replace />}
          />
        </Routes>
      </Suspense>
    </RouteErrorBoundary>
  );
}
