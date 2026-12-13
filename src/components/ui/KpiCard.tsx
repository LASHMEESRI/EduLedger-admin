import type { LucideIcon } from 'lucide-react';

interface KpiCardProps {
  label: string;
  value: string | number;
  sublabel?: string;
  icon?: LucideIcon;
  tone?: 'default' | 'success' | 'warning' | 'danger' | 'accent';
}

export function KpiCard({
  label,
  value,
  sublabel,
  icon: Icon,
  tone = 'default',
}: KpiCardProps) {
  const iconWrapClass =
    tone === 'success'
      ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400'
      : tone === 'warning'
      ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400'
      : tone === 'danger'
      ? 'bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400'
      : tone === 'accent'
      ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400'
      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400';

  return (
    <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-2xs hover:border-slate-300 dark:hover:border-slate-700 hover:shadow-xs transition-all duration-150">
      <div className="flex items-start justify-between gap-3">
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
          {label}
        </span>
        {Icon && (
          <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${iconWrapClass}`}>
            <Icon className="h-3.5 w-3.5" />
          </div>
        )}
      </div>
      <div className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 tabular-nums">
        {value}
      </div>
      {sublabel && (
        <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
          {sublabel}
        </div>
      )}
    </div>
  );
}
