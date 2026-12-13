import { ArrowRight, Award, Bell, MessageSquare, UserPlus } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../components/ui/EmptyState';
import { staffApiRequest } from '../context/StaffAuthContext';
import { formatDateTime } from '../utils/formatters';

interface NotificationItem {
  id: string;
  category: 'doubt' | 'enrollment' | 'certificate';
  priority: 'high' | 'normal';
  title: string;
  message: string;
  courseId: string;
  courseName: string;
  link: string;
  timestamp: string;
}

export function StaffNotificationsPage() {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadAttentionCount, setUnreadAttentionCount] = useState(0);
  const [filter, setFilter] = useState<'all' | 'doubt' | 'enrollment' | 'certificate'>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await staffApiRequest<{
        success: boolean;
        data: {
          items: NotificationItem[];
          unreadAttentionCount: number;
        };
      }>('/api/staff-portal/notifications');
      setItems(res.data.items || []);
      setUnreadAttentionCount(res.data.unreadAttentionCount || 0);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load notifications.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  const filtered = items.filter((item) => filter === 'all' || item.category === filter);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Activity & Alerts
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Live database feed of pending doubts, student enrollments, and course completions ({unreadAttentionCount} doubts awaiting response)
          </p>
        </div>

        <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5 text-xs">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'doubt', label: 'Doubts' },
              { id: 'enrollment', label: 'Enrollments' },
              { id: 'certificate', label: 'Certificates' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilter(t.id)}
              className={`rounded-md px-3 py-1.5 font-medium cursor-pointer ${
                filter === t.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-xs text-slate-500">
          Loading notifications...
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No recent notifications"
          description="New doubts, student enrollments, and completions in your assigned courses will appear here."
        />
      ) : (
        <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
          {filtered.map((item) => {
            const Icon =
              item.category === 'doubt'
                ? MessageSquare
                : item.category === 'certificate'
                  ? Award
                  : UserPlus;
            return (
              <div
                key={item.id}
                className="p-4 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
                      item.category === 'doubt'
                        ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-600'
                        : item.category === 'certificate'
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-600'
                          : 'bg-teal-50 dark:bg-teal-950/40 border-teal-200 dark:border-teal-800 text-teal-600'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {item.title}
                      </span>
                      <span className="text-[11px] text-slate-400 tabular-nums">
                        · {formatDateTime(item.timestamp)}
                      </span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300">{item.message}</p>
                  </div>
                </div>

                <Link
                  to={item.link}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-[11px] font-medium text-teal-700 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/30 whitespace-nowrap shrink-0"
                >
                  <span>Open</span>
                  <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
