import { Skeleton } from '../components/ui/Feedback';
import { cn } from '../lib/utils';

/**
 * Enquanto o chunk da tela baixa. Aparece com um pequeno atraso (fade-in) para
 * não piscar quando o download é rápido.
 */
export default function RouteFallback({ className }: { className?: string }) {
  return (
    <div
      role="status"
      aria-busy="true"
      className={cn(
        'space-y-6 w-full transition-opacity duration-300 delay-150 opacity-100 starting:opacity-0',
        className,
      )}
    >
      <span className="sr-only">Carregando…</span>
      <div className="space-y-2.5">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-7 w-64 max-w-full" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <div className="rounded-xl border border-slate-800 bg-slate-900/50 shadow-(--shadow-card) p-5 space-y-3">
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-9 w-5/6" />
        <Skeleton className="h-9 w-2/3" />
      </div>
    </div>
  );
}
