import {
  AlertCircle,
  CheckCircle2,
  Clock,
  MinusCircle,
  XCircle,
} from 'lucide-react';

type StatusVariant = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

const variantMap: Record<string, StatusVariant> = {
  Paid: 'success',
  Completed: 'success',
  Present: 'success',
  Active: 'success',
  Ongoing: 'info',
  'In Progress': 'info',
  Online: 'info',
  'Auto-Login': 'info',
  'Partially Paid': 'warning',
  Upcoming: 'warning',
  'On Leave': 'warning',
  Pending: 'danger',
  Absent: 'danger',
  Resigned: 'danger',
  Offline: 'neutral',
  Archived: 'neutral',
  Manual: 'neutral',
  'Not Started': 'neutral',
};

export function StatusText({
  status,
  variant,
}: {
  status: string;
  variant?: StatusVariant;
}) {
  const resolved = variant ?? variantMap[status] ?? 'neutral';

  const colorClass =
    resolved === 'success'
      ? 'text-emerald-700 dark:text-emerald-400'
      : resolved === 'warning'
      ? 'text-amber-700 dark:text-amber-400'
      : resolved === 'danger'
      ? 'text-red-700 dark:text-red-400'
      : resolved === 'info'
      ? 'text-indigo-700 dark:text-indigo-400'
      : 'text-slate-600 dark:text-slate-400';

  const Icon =
    resolved === 'success'
      ? CheckCircle2
      : resolved === 'warning'
      ? Clock
      : resolved === 'danger'
      ? XCircle
      : resolved === 'info'
      ? AlertCircle
      : MinusCircle;

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${colorClass}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>{status}</span>
    </span>
  );
}
