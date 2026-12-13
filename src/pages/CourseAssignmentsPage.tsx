import { AlertTriangle, Link2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { type Column, DataTable } from '../components/ui/DataTable';
import { EmptyState } from '../components/ui/EmptyState';
import { StatusText } from '../components/ui/StatusBadge';
import { Toast, type ToastMessage } from '../components/ui/Toast';
import { apiRequest } from '../services/api';
import type { CourseItem, StaffMember } from '../types';

export function CourseAssignmentsPage() {
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<'course-wise' | 'trainer-wise' | 'reassignment'>('course-wise');
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [crsRes, stRes] = await Promise.all([
        apiRequest<{ success: boolean; data: CourseItem[] }>('/api/courses?deleted=0'),
        apiRequest<{ success: boolean; data: StaffMember[] }>('/api/staff?deleted=0'),
      ]);
      setCourses(crsRes.data);
      setStaff(stRes.data.filter((s) => s.employmentStatus !== 'Resigned'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load assignments.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAssign = async (courseId: string, trainerId: string) => {
    setUpdatingId(courseId);
    setError(null);
    try {
      const res = await apiRequest<{ success: boolean; message?: string }>(
        `/api/courses/${courseId}/assign-trainer`,
        {
          method: 'PATCH',
          body: JSON.stringify({ trainerId: trainerId || null }),
        }
      );
      setToast({
        type: 'success',
        text: res.message || 'Trainer assignment updated and synchronized across enrollments.',
      });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to assign trainer.');
    } finally {
      setUpdatingId(null);
    }
  };

  const flaggedCourses = courses.filter((c) => c.needsTrainerReassignment);

  const courseColumns: Column<CourseItem>[] = [
    {
      key: 'courseId',
      header: 'Course ID',
      sortValue: (c) => c.courseId,
      render: (c) => <span className="font-mono font-medium">{c.courseId}</span>,
    },
    {
      key: 'category',
      header: 'Category',
      sortValue: (c) => c.category,
      render: (c) => <span>{c.category}</span>,
    },
    {
      key: 'courseName',
      header: 'Course',
      sortValue: (c) => c.courseName,
      render: (c) => (
        <div>
          <div className="font-medium text-slate-900 dark:text-slate-100">{c.courseName}</div>
          {c.needsTrainerReassignment && (
            <div className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 dark:text-amber-400">
              <AlertTriangle className="h-3 w-3 shrink-0" />
              <span>Trainer resigned — reassignment required</span>
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (c) => <StatusText status={c.status} />,
    },
    {
      key: 'trainer',
      header: 'Assigned Trainer (Active Staff Only)',
      render: (c) => {
        const currentIsResigned = Boolean(
          c.trainer && (c.trainer.delete_status === 1 || c.trainer.employmentStatus === 'Resigned')
        );
        return (
          <select
            value={c.trainer?._id || ''}
            disabled={updatingId === c._id}
            onChange={(e) => handleAssign(c._id, e.target.value)}
            className={`rounded-lg border bg-white dark:bg-slate-950 px-3 py-1.5 text-xs min-w-[240px] ${
              c.needsTrainerReassignment
                ? 'border-amber-400 dark:border-amber-700'
                : 'border-slate-200 dark:border-slate-700'
            }`}
          >
            <option value="">Unassigned</option>
            {currentIsResigned && c.trainer && (
              <option value={c.trainer._id} disabled>
                {c.trainer.fullName} ({c.trainer.staffId}) — Resigned (Reassign)
              </option>
            )}
            {staff.map((s) => (
              <option key={s._id} value={s._id}>
                {s.fullName} ({s.staffId} · {s.handlingSubject})
              </option>
            ))}
          </select>
        );
      },
    },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
          Course Trainer Assignments
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Manage database-referenced assignments between courses and active staff trainers (resigned trainers are blocked from new assignments)
        </p>
      </div>

      <Toast toast={toast} onDismiss={() => setToast(null)} />

      {flaggedCourses.length > 0 && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-900/70 bg-amber-50 dark:bg-amber-950/30 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-800 dark:text-amber-300">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              <strong>{flaggedCourses.length}</strong> course(s) flagged for trainer reassignment.
              Historical trainer references stay preserved until reassigned.
            </span>
          </div>
          {view !== 'reassignment' && (
            <button
              type="button"
              onClick={() => setView('reassignment')}
              className="rounded-lg border border-amber-300 dark:border-amber-800 bg-white dark:bg-slate-900 px-3 py-1 font-medium cursor-pointer"
            >
              Filter Flagged Courses
            </button>
          )}
        </div>
      )}

      <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 p-0.5">
        <button
          type="button"
          onClick={() => setView('course-wise')}
          className={`rounded-md px-3.5 py-1.5 text-xs font-medium cursor-pointer ${
            view === 'course-wise'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Course-Wise Trainers
        </button>
        <button
          type="button"
          onClick={() => setView('trainer-wise')}
          className={`rounded-md px-3.5 py-1.5 text-xs font-medium cursor-pointer ${
            view === 'trainer-wise'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Trainer-Wise Courses
        </button>
        <button
          type="button"
          onClick={() => setView('reassignment')}
          className={`rounded-md px-3.5 py-1.5 text-xs font-medium cursor-pointer tabular-nums ${
            view === 'reassignment'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Needs Reassignment ({flaggedCourses.length})
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 px-4 py-2.5 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {view === 'course-wise' || view === 'reassignment' ? (
        <DataTable
          data={view === 'reassignment' ? flaggedCourses : courses}
          columns={courseColumns}
          rowKey={(c) => c._id}
          loading={loading}
          emptyState={
            <EmptyState
              icon={Link2}
              title={
                view === 'reassignment'
                  ? 'No courses require trainer reassignment'
                  : 'No active courses'
              }
              description={
                view === 'reassignment'
                  ? 'All active courses currently have active or unassigned trainers.'
                  : 'Add courses to assign trainers.'
              }
            />
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {staff.map((member) => {
            const assigned = courses.filter((c) => c.trainer?._id === member._id);
            return (
              <div
                key={member._id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {member.fullName}
                    </div>
                    <div className="text-xs text-slate-500">
                      {member.staffId} · {member.handlingSubject}
                    </div>
                  </div>
                  <StatusText status={member.employmentStatus} />
                </div>

                {assigned.length === 0 ? (
                  <p className="text-xs text-slate-400 py-2">No courses assigned yet.</p>
                ) : (
                  <div className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-slate-200 dark:border-slate-800 text-xs">
                    {assigned.map((c) => (
                      <div key={c._id} className="py-2 flex items-center justify-between">
                        <div>
                          <span className="font-mono text-slate-500 mr-2">{c.courseId}</span>
                          <span className="font-medium">{c.courseName}</span>
                        </div>
                        <span className="text-slate-500">{c.category}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
