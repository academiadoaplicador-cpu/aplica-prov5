import { Suspense, useEffect } from 'react';
import { useCalculatorMode } from '../../contexts/CalculatorModeContext';
import AppStaticRoutes from './AppStaticRoutes';
import { User } from '../../types';
import RouteFallback from '../../routes/RouteFallback';
import RouteErrorBoundary from '../../routes/RouteErrorBoundary';
import {
  AutomotiveCalculator,
  BudgetHistory,
  CostsOverview,
  DashboardOverview,
  DecorativeCalculator,
  GuiaTecnicoPage,
  ProfileView,
  RegionRequestsPage,
} from '../../routes/lazyPages';

interface AppMainContentProps {
  user: User;
}

/**
 * Com o navegador ocioso, baixa as telas do dia a dia do aplicador (as
 * calculadoras primeiro): trocar de tela fica instantâneo, sem o esqueleto de
 * carregamento. Catálogo, bases e painel admin continuam sob demanda (o
 * catálogo leva junto a biblioteca de planilhas).
 */
const EVERYDAY_PAGES = [
  AutomotiveCalculator,
  DecorativeCalculator,
  DashboardOverview,
  BudgetHistory,
  RegionRequestsPage,
  CostsOverview,
  ProfileView,
  GuiaTecnicoPage,
];

function usePreloadEverydayPages() {
  useEffect(() => {
    let idleId: number | undefined;
    // Espera a tela atual buscar os dados dela antes de disputar a rede.
    const timer = window.setTimeout(() => {
      const preload = () => {
        for (const page of EVERYDAY_PAGES) page.preload();
      };
      if (typeof window.requestIdleCallback === 'function') {
        idleId = window.requestIdleCallback(preload, { timeout: 5000 });
      } else {
        preload();
      }
    }, 3000);
    return () => {
      window.clearTimeout(timer);
      if (idleId !== undefined) window.cancelIdleCallback(idleId);
    };
  }, []);
}

export default function AppMainContent({ user }: AppMainContentProps) {
  const { mode, appPath } = useCalculatorMode();
  usePreloadEverydayPages();

  // O estado digitado nas calculadoras sobrevive à troca de tela pelo rascunho
  // salvo (budgetDraftStorage), não por ficarem montadas.
  let content;
  if (mode === 'decorative') {
    content = <DecorativeCalculator key="decorative-calculator" />;
  } else if (mode === 'automotive') {
    content = <AutomotiveCalculator key="automotive-calculator" />;
  } else {
    content = <AppStaticRoutes key={appPath} path={appPath} user={user} />;
  }

  return (
    <RouteErrorBoundary resetKey={mode ?? appPath}>
      <Suspense fallback={<RouteFallback />}>{content}</Suspense>
    </RouteErrorBoundary>
  );
}
