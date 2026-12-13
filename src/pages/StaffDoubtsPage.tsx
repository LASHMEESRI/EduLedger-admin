import { MessageSquare, Search } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { StaffDoubtCard } from '../components/staff/StaffDoubtCard';
import { EmptyState } from '../components/ui/EmptyState';
import { Pagination } from '../components/ui/Pagination';
import { Toast, type ToastMessage } from '../components/ui/Toast';
import { staffApiRequest } from '../context/StaffAuthContext';
import type { PaginationMeta } from '../types';
import type { DoubtWorkflowStatus, StaffDoubtRecord } from '../types/staffPortal';

interface AssignedCourseOption {
  _id: string;
  courseId: string;
  courseName: string;
}

export function StaffDoubtsPage() {
  const [doubts, setDoubts] = useState<StaffDoubtRecord[]>([]);
  const [courses, setCourses] = useState<AssignedCourseOption[]>([]);
  const [counts, setCounts] = useState({
    All: 0,
    Pending: 0,
    'In Progress': 0,
    Answered: 0,
    Resolved: 0,
  });
  const [pagination, setPagination] = useState<PaginationMeta | null>(null);
  const [statusFilter, setStatusFilter] = useState('All');
  const [courseFilter, setCourseFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [busyDoubtId, setBusyDoubtId] = useState<string | null>(null);

  useEffect(() => {
    staffApiRequest<{ success: boolean; data: AssignedCourseOption[] }>(
      '/api/staff-portal/courses'
    )
      .then((res) => setCourses(res.data || []))
      .catch(() => {});
  }, []);

  const loadDoubts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ page: String(page), limit: '15' });
      if (statusFilter !== 'All') params.set('status', statusFilter);
      if (courseFilter) params.set('courseId', courseFilter);
      if (search.trim()) params.set('search', search.trim());

      const res = await staffApiRequest<{
        success: boolean;
        data: StaffDoubtRecord[];
        counts: typeof counts;
        pagination: PaginationMeta;
      }>(`/api/staff-portal/doubts?${params}`);

      setDoubts(res.data || []);
      if (res.counts) setCounts(res.counts);
      setPagination(res.pagination || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load student doubts.');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, courseFilter, search]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadDoubts();
    }, 180);
    return () => clearTimeout(timer);
  }, [loadDoubts]);

  const handleReply = async (
    doubtId: string,
    message: string,
    nextStatus?: DoubtWorkflowStatus
  ) => {
    setBusyDoubtId(doubtId);
    try {
      await staffApiRequest(`/api/staff-portal/doubts/${doubtId}/reply`, {
        method: 'POST',
        body: JSON.stringify({ message, status: nextStatus }),
      });
      setToast({ type: 'success', text: 'Reply posted to student.' });
      await loadDoubts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to post reply.');
    } finally {
      setBusyDoubtId(null);
    }
  };

  const handleStatusChange = async (doubtId: string, status: DoubtWorkflowStatus) => {
    setBusyDoubtId(doubtId);
    try {
      await staffApiRequest(`/api/staff-portal/doubts/${doubtId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setToast({ type: 'success', text: `Doubt marked as ${status}.` });
      await loadDoubts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update doubt status.');
    } finally {
      setBusyDoubtId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
          Student Doubt Management
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Respond to student questions across your assigned courses and keep conversation threads synchronized with LearnSphere User
        </p>
      </div>

      <Toast toast={toast} onDismiss={() => setToast(null)} />

      <div className="space-y-3 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5">
            {(['All', 'Pending', 'In Progress', 'Answered', 'Resolved'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => {
                  setPage(1);
                  setStatusFilter(st);
                }}
                className={`rounded-md px-3 py-1.5 font-medium whitespace-nowrap tabular-nums cursor-pointer ${
                  statusFilter === st
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {st} ({counts[st]})
              </button>
            ))}
          </div>

          <select
            value={courseFilter}
            onChange={(e) => {
              setPage(1);
              setCourseFilter(e.target.value);
            }}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5"
          >
            <option value="">All Assigned Courses</option>
            {courses.map((c) => (
              <option key={c._id} value={c._id}>
                {c.courseId} — {c.courseName}
              </option>
            ))}
          </select>
        </div>

        <div className="relative max-w-md">
          <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search by Doubt ID, student name, topic, or question..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-9 pr-3 py-1.5 focus:outline-none focus:border-teal-500"
          />
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-xs text-slate-500">
          Loading student doubts...
        </div>
      ) : doubts.length === 0 ? (
        <EmptyState
          icon={MessageSquare}
          title="No doubts match this filter"
          description="Student questions raised in your assigned courses will appear here for review."
        />
      ) : (
        <div className="space-y-3.5">
          {doubts.map((d) => (
            <StaffDoubtCard
              key={d._id}
              doubt={d}
              busy={busyDoubtId === d._id}
              onReply={handleReply}
              onStatusChange={handleStatusChange}
            />
          ))}
        </div>
      )}

      <Pagination pagination={pagination} onPageChange={setPage} />
    </div>
  );
}
