import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';

export interface TabItem<T extends string> {
  value: T;
  label: ReactNode;
  icon?: ReactNode;
  count?: number;
}

interface TabsProps<T extends string> {
  items: TabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  /** underline: navegação de seção. segmented: filtros/alternância compacta. */
  variant?: 'underline' | 'segmented';
  className?: string;
  'aria-label'?: string;
}

export default function Tabs<T extends string>({
  items,
  value,
  onChange,
  variant = 'underline',
  className,
  ...aria
}: TabsProps<T>) {
  if (variant === 'segmented') {
    return (
      <div
        role="tablist"
        aria-label={aria['aria-label']}
        className={cn('inline-flex items-center gap-1 rounded-lg bg-slate-900 p-1 ring-1 ring-slate-800 max-w-full overflow-x-auto scrollbar-none', className)}
      >
        {items.map((item) => {
          const active = item.value === value;
          return (
            <button
              key={item.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChange(item.value)}
              className={cn(
                'inline-flex items-center gap-1.5 h-8 px-3 rounded-md text-sm font-medium whitespace-nowrap transition-colors [&_svg]:size-4',
                active ? 'bg-slate-700/70 text-white shadow-sm' : 'text-slate-400 hover:text-white',
              )}
            >
              {item.icon}
              {item.label}
              {item.count !== undefined && <TabCount active={active}>{item.count}</TabCount>}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      role="tablist"
      aria-label={aria['aria-label']}
      className={cn('flex items-center gap-6 border-b border-slate-800 overflow-x-auto scrollbar-none', className)}
    >
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.value)}
            className={cn(
              'relative inline-flex items-center gap-2 h-11 text-sm font-medium whitespace-nowrap transition-colors [&_svg]:size-4',
              active ? 'text-white' : 'text-slate-400 hover:text-slate-200',
            )}
          >
            {item.icon}
            {item.label}
            {item.count !== undefined && <TabCount active={active}>{item.count}</TabCount>}
            {active && <span className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-brand-500" />}
          </button>
        );
      })}
    </div>
  );
}

function TabCount({ active, children }: { active: boolean; children: ReactNode }) {
  return (
    <span
      className={cn(
        'min-w-5 h-5 px-1.5 grid place-items-center rounded-full text-xs tabular-nums',
        active ? 'bg-brand-500/20 text-brand-300' : 'bg-slate-800 text-slate-400',
      )}
    >
      {children}
    </span>
  );
}
