import { Edit3, TrendingUp } from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { type Column, DataTable } from '../components/ui/DataTable';
import { EmptyState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';
import { StatusText } from '../components/ui/StatusBadge';
import { apiRequest } from '../services/api';
import type { CourseItem } from '../types';
import { formatDate, formatDateInput } from '../utils/formatters';

interface EnrollmentRow {
  _id: string;
  student: {
    _id: string;
    studentId: string;
    fullName: string;
    learningMode: string;
  };
  course: {
    _id: string;
    courseId: string;
    courseName: string;
    startDate: string | null;
    endDate: string | null;
  };
  trainer: {
    _id: string;
    fullName: string;
  } | null;
  progressPercentage: number;
  completionStatus: 'Not Started' | 'In Progress' | 'Completed';
  completionDate: string | null;
}

export function CourseProgressPage() {
  const [enrollments, setEnrollments] = useState<EnrollmentRow[]>([]);
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [courseFilter, setCourseFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [editing, setEditing] = useState<EnrollmentRow | null>(null);
  const [progressValue, setProgressValue] = useState('0');
  const [statusValue, setStatusValue] = useState<'Not Started' | 'In Progress' | 'Completed'>(
    'Not Started'
  );
  const [completionDate, setCompletionDate] = useState('');
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (courseFilter) params.set('courseId', courseFilter);
      if (statusFilter) params.set('completionStatus', statusFilter);

      const [enrRes, crsRes] = await Promise.all([
        apiRequest<{ success: boolean; data: EnrollmentRow[] }>(`/api/enrollments?${params}`),
        apiRequest<{ success: boolean; data: CourseItem[] }>('/api/courses?deleted=0'),
      ]);
      setEnrollments(enrRes.data);
      setCourses(crsRes.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load course progress.');
    } finally {
      setLoading(false);
    }
  }, [courseFilter, statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openEdit = (row: EnrollmentRow) => {
    setEditing(row);
    setProgressValue(String(row.progressPercentage));
    setStatusValue(row.completionStatus);
    setCompletionDate(
      row.completionDate ? formatDateInput(row.completionDate) : formatDateInput(new Date())
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      await apiRequest(`/api/enrollments/${editing._id}/progress`, {
        method: 'PATCH',
        body: JSON.stringify({
          progressPercentage: Number(progressValue),
          completionStatus: statusValue,
          completionDate: statusValue === 'Completed' ? completionDate : null,
        }),
      });
      setEditing(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update progress.');
    } finally {
      setSaving(false);
    }
  };

  const columns: Column<EnrollmentRow>[] = [
    {
      key: 'student',
      header: 'Student',
      sortValue: (r) => r.student?.fullName || '',
      render: (r) => (
        <div>
          <div className="font-medium">{r.student?.fullName}</div>
          <div className="text-[11px] font-mono text-slate-500">
            {r.student?.studentId} · {r.student?.learningMode}
          </div>
        </div>
      ),
    },
    {
      key: 'course',
      header: 'Course & Trainer',
      sortValue: (r) => r.course?.courseName || '',
      render: (r) => (
        <div>
          <div>{r.course?.courseName}</div>
          <div className="text-[11px] text-slate-500">
            Trainer: {r.trainer?.fullName || 'Unassigned'}
          </div>
        </div>
      ),
    },
    {
      key: 'dates',
      header: 'Batch Window',
      render: (r) => (
        <span className="font-mono text-[11px] text-slate-500 whitespace-nowrap">
          {formatDate(r.course?.startDate)} – {formatDate(r.course?.endDate)}
        </span>
      ),
    },
    {
      key: 'progress',
      header: 'Progress',
      sortValue: (r) => r.progressPercentage,
      render: (r) => (
        <div className="w-36 space-y-1">
          <div className="flex justify-between text-[11px] tabular-nums">
            <span>Completion</span>
            <span className="font-semibold">{r.progressPercentage}%</span>
          </div>
          <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full transition-all ${
                r.completionStatus === 'Completed' ? 'bg-emerald-600' : 'bg-indigo-600'
              }`}
              style={{ width: `${r.progressPercentage}%` }}
            />
          </div>
        </div>
      ),
    },
    {
      key: 'completionStatus',
      header: 'Status',
      sortValue: (r) => r.completionStatus,
      render: (r) => (
        <div>
          <StatusText status={r.completionStatus} />
          {r.completionDate && (
            <div className="text-[11px] font-mono text-slate-500">
              {formatDate(r.completionDate)}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Update',
      align: 'right',
      render: (r) => (
        <button
          type="button"
          onClick={() => openEdit(r)}
          className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 cursor-pointer"
        >
          <Edit3 className="h-3.5 w-3.5" />
          <span>Update</span>
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
          Course Progress & Completion
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Track individual progress percentages and manually verify course completion milestones
        </p>
      </div>

      {/* Course-wise completion summary strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {courses.map((c) => {
          const stats = c.completionStats ?? {
            total: 0,
            completed: 0,
            inProgress: 0,
            notStarted: 0,
          };
          const pct = stats.total > 0 ? Math.round((stats.completed / stats.total) * 100) : 0;
          return (
            <div
              key={c._id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2"
            >
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                {c.courseName}
              </div>
              <div className="flex items-baseline justify-between text-xs">
                <span className="text-slate-500">Completed</span>
                <span className="font-semibold tabular-nums">
                  {stats.completed}/{stats.total} ({pct}%)
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div className="h-full bg-emerald-600" style={{ width: `${pct}%` }} />
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 text-xs">
        <select
          value={courseFilter}
          onChange={(e) => setCourseFilter(e.target.value)}
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5"
        >
          <option value="">All Courses</option>
          {courses.map((c) => (
            <option key={c._id} value={c._id}>
              {c.courseName}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5"
        >
          <option value="">All Statuses</option>
          <option value="Not Started">Not Started</option>
          <option value="In Progress">In Progress</option>
          <option value="Completed">Completed</option>
        </select>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 px-4 py-2.5 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      <DataTable
        data={enrollments}
        columns={columns}
        rowKey={(r) => r._id}
        loading={loading}
        emptyState={
          <EmptyState
            icon={TrendingUp}
            title="No active course enrollments"
            description="Student course progress and completion milestones appear once students are enrolled."
          />
        }
      />

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing ? `Update Progress — ${editing.student?.fullName}` : ''}
        subtitle={editing ? editing.course?.courseName : ''}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSave} className="space-y-4 text-xs">
          <div>
            <div className="flex justify-between mb-1 font-medium">
              <span>Progress Percentage</span>
              <span className="tabular-nums font-semibold">{progressValue}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              value={progressValue}
              onChange={(e) => setProgressValue(e.target.value)}
              className="w-full accent-indigo-600"
            />
          </div>

          <div>
            <label className="block font-medium mb-1">Completion Status</label>
            <select
              value={statusValue}
              onChange={(e) => setStatusValue(e.target.value as any)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
            >
              <option value="Not Started">Not Started</option>
              <option value="In Progress">In Progress</option>
              <option value="Completed">Completed</option>
            </select>
          </div>

          {statusValue === 'Completed' && (
            <div>
              <label className="block font-medium mb-1">Completion Date</label>
              <input
                type="date"
                value={completionDate}
                onChange={(e) => setCompletionDate(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                required
              />
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Updating...' : 'Save Progress'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
