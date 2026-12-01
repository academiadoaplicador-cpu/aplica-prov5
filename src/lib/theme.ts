import { useCallback, useSyncExternalStore } from 'react';

export type Theme = 'light' | 'dark';

/** Mesma chave lida pelo script em index.html (aplica o tema antes do React, sem piscar). */
export const THEME_STORAGE_KEY = 'aplica:tema';

const listeners = new Set<() => void>();

export function getTheme(): Theme {
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
}

export function setTheme(theme: Theme) {
  const root = document.documentElement;
  // Sem isso, cada elemento anima a troca de cor no seu próprio ritmo.
  root.classList.add('theme-switching');
  root.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'light' ? '#f3f5f9' : '#020617');
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    /* sem localStorage: vale só nesta visita */
  }
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('theme-switching')));
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useTheme() {
  const theme = useSyncExternalStore(subscribe, getTheme, () => 'dark' as Theme);
  const toggleTheme = useCallback(() => setTheme(getTheme() === 'light' ? 'dark' : 'light'), []);
  return { theme, toggleTheme, setTheme };
}
