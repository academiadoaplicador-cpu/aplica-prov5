import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../lib/theme';
import { cn } from '../lib/utils';

/**
 * Alterna entre tema claro e escuro.
 * - `icon`: botão quadrado só com o ícone (barras e cabeçalhos).
 * - `row`: linha com ícone e texto (menus).
 */
export default function ThemeToggle({ variant = 'icon', className }: { variant?: 'icon' | 'row'; className?: string }) {
  const { theme, toggleTheme } = useTheme();
  const isLight = theme === 'light';
  const label = isLight ? 'Usar tema escuro' : 'Usar tema claro';
  const icon = isLight ? <Moon /> : <Sun />;

  if (variant === 'row') {
    return (
      <button
        type="button"
        onClick={toggleTheme}
        className={cn(
          'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-slate-300 transition-colors hover:bg-slate-800/60 hover:text-white [&_svg]:size-[18px] [&_svg]:text-slate-500',
          className,
        )}
      >
        {icon}
        <span className="flex-1">{isLight ? 'Tema escuro' : 'Tema claro'}</span>
        <span className="text-xs font-normal text-slate-500">{isLight ? 'Claro' : 'Escuro'}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      title={label}
      className={cn(
        'grid size-8 shrink-0 place-items-center rounded-md text-slate-500 transition-colors hover:bg-slate-800/60 hover:text-white [&_svg]:size-4',
        className,
      )}
    >
      {icon}
    </button>
  );
}

/** Versão flutuante para telas sem menu (escolha de perfil, login, cadastro). */
export function FloatingThemeToggle() {
  return (
    <ThemeToggle className="fixed right-3 top-[max(0.75rem,env(safe-area-inset-top))] z-50 size-10 rounded-lg border border-slate-800 bg-slate-900/80 backdrop-blur-md shadow-(--shadow-card)" />
  );
}
