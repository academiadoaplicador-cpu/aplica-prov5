import {
  forwardRef,
  type InputHTMLAttributes,
  type LabelHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '../../lib/utils';

/**
 * Classe base de todo controle de formulário. Use direto quando o input tiver
 * um wrapper próprio (ícone, sufixo): `className={cn(inputClass, 'pl-10')}`.
 * text-base no mobile evita o zoom automático do iOS.
 */
export const inputClass =
  'w-full h-10 rounded-lg border border-slate-700/80 bg-slate-950/60 px-3 text-base sm:text-sm text-white ' +
  'placeholder:text-slate-500 transition-colors ' +
  'hover:border-slate-600 focus:outline-none focus:border-brand-500 focus:ring-3 focus:ring-brand-500/20 ' +
  'disabled:opacity-50 disabled:cursor-not-allowed aria-invalid:border-red-500/70 aria-invalid:focus:ring-red-500/20';

export const labelClass = 'block text-sm font-medium text-slate-300 mb-1.5';
export const hintClass = 'mt-1.5 text-xs text-slate-500 leading-relaxed';
export const errorClass = 'mt-1.5 text-xs text-red-400';

export function Label({ className, ...props }: LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn(labelClass, className)} {...props} />;
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input(
  { className, ...props },
  ref,
) {
  return <input ref={ref} className={cn(inputClass, className)} {...props} />;
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea({ className, rows = 3, ...props }, ref) {
    return <textarea ref={ref} rows={rows} className={cn(inputClass, 'h-auto py-2.5 resize-y min-h-20', className)} {...props} />;
  },
);

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select(
  { className, children, ...props },
  ref,
) {
  return (
    <div className="relative">
      <select ref={ref} className={cn(inputClass, 'appearance-none pr-9 cursor-pointer', className)} {...props}>
        {children}
      </select>
      <ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-500" />
    </div>
  );
});

interface FieldProps {
  label?: ReactNode;
  htmlFor?: string;
  hint?: ReactNode;
  error?: ReactNode;
  required?: boolean;
  className?: string;
  children: ReactNode;
}

/** Agrupa label + controle + dica/erro com espaçamento padrão. */
export function Field({ label, htmlFor, hint, error, required, className, children }: FieldProps) {
  return (
    <div className={cn('min-w-0', className)}>
      {label && (
        <Label htmlFor={htmlFor}>
          {label}
          {required && <span className="text-red-400 ml-0.5">*</span>}
        </Label>
      )}
      {children}
      {error ? <p className={errorClass}>{error}</p> : hint ? <p className={hintClass}>{hint}</p> : null}
    </div>
  );
}
