import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '../../lib/utils';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success' | 'link';
export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon' | 'icon-sm';

const base =
  'inline-flex items-center justify-center gap-2 font-medium whitespace-nowrap select-none transition-colors ' +
  'disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none ' +
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500';

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-brand-600 text-white hover:bg-brand-500 active:bg-brand-700 shadow-sm shadow-brand-950/50',
  secondary:
    'bg-slate-900 text-slate-200 border border-slate-700/80 hover:bg-slate-800 hover:border-slate-600 hover:text-white',
  ghost: 'text-slate-400 hover:text-white hover:bg-slate-800/70',
  danger: 'bg-red-600/10 text-red-400 border border-red-500/25 hover:bg-red-600 hover:text-white hover:border-red-600',
  success: 'bg-emerald-600 text-white hover:bg-emerald-500 active:bg-emerald-700 shadow-sm shadow-emerald-950/50',
  link: 'text-brand-400 hover:text-brand-300 underline-offset-4 hover:underline px-0! h-auto!',
};

const sizes: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-xs rounded-lg [&_svg]:size-3.5',
  md: 'h-10 px-4 text-sm rounded-lg [&_svg]:size-4',
  lg: 'h-12 px-5 text-sm rounded-xl [&_svg]:size-[18px]',
  icon: 'size-10 rounded-lg [&_svg]:size-[18px]',
  'icon-sm': 'size-8 rounded-lg [&_svg]:size-4',
};

/** Classes do botão, para usar em <Link>/<a> com a mesma aparência. */
export function buttonClass(variant: ButtonVariant = 'secondary', size: ButtonSize = 'md', className?: string) {
  return cn(base, variants[variant], sizes[size], className);
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Ícone Lucide à esquerda do texto. */
  icon?: ReactNode;
  /** Ícone à direita (ex.: ChevronRight, ArrowUpRight). */
  iconRight?: ReactNode;
  loading?: boolean;
  fullWidth?: boolean;
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', icon, iconRight, loading, fullWidth, className, disabled, children, type = 'button', ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonClass(variant, size, cn(fullWidth && 'w-full', className))}
      {...props}
    >
      {loading ? <Loader2 className="animate-spin shrink-0" /> : icon}
      {children}
      {!loading && iconRight}
    </button>
  );
});

export default Button;
