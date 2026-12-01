import { useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';

interface CollapsibleSectionProps {
  title: string;
  icon?: ReactNode;
  defaultOpen?: boolean;
  actions?: ReactNode;
  badge?: string;
  children: ReactNode;
  className?: string;
}

export default function CollapsibleSection({
  title,
  icon,
  defaultOpen = true,
  actions,
  badge,
  children,
  className,
}: CollapsibleSectionProps) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <section
      className={cn(
        'rounded-xl border border-slate-800 bg-slate-900/50 shadow-(--shadow-card) overflow-hidden',
        className,
      )}
    >
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="w-full flex items-center gap-3 px-5 py-4 min-h-14 text-left transition-colors hover:bg-slate-800/30 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-500"
      >
        {icon && (
          <span className="grid place-items-center size-8 shrink-0 rounded-lg bg-slate-800/80 text-slate-300 [&_svg]:size-4">
            {icon}
          </span>
        )}
        <div className="flex-1 min-w-0">
          <h3 className="text-[15px] font-semibold text-white leading-6">{title}</h3>
          {badge && <p className="text-sm text-slate-400 mt-0.5 truncate">{badge}</p>}
        </div>
        {actions && (
          <div className="flex items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
            {actions}
          </div>
        )}
        <ChevronDown
          size={18}
          className={cn('text-slate-500 shrink-0 transition-transform', open && 'rotate-180')}
        />
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-5 pb-5 pt-4 border-t border-slate-800/80 space-y-5">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
