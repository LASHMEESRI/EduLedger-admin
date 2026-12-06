import {
  AlertTriangle,
  Archive,
  BookOpen,
  Edit3,
  Eye,
  Plus,
  RotateCcw,
  Search,
} from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { type Column, DataTable } from '../components/ui/DataTable';
import { EmptyState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';
import { Pagination } from '../components/ui/Pagination';
import { StatusText } from '../components/ui/StatusBadge';
import { Toast, type ToastMessage } from '../components/ui/Toast';
import { apiRequest } from '../services/api';
import type { CourseItem, PaginationMeta, StaffMember } from '../types';
import { formatDate, formatDateInput, formatINR } from '../utils/formatters';

interface CourseFormState {
  courseName: string;
  category: 'Non-Technical' | 'Technical';
  description: string;
  price: string;
  startDate: string;
  endDate: string;
  trainer: string;
  duration: string;
  status: 'Upcoming' | 'Ongoing' | 'Completed';
}

const emptyForm: CourseFormState = {
  courseName: '',
  category: 'Technical',
  description: '',
  price: '0',
  startDate: '',
  endDate: '',
  trainer: '',
  duration: '',
  status: 'Upcoming',
};

export function CoursesPage() {
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [viewDeleted, setViewDeleted] = useState<'0' | '1'>('0');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<CourseItem | null>(null);
  const [form, setForm] = useState<CourseFormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [detailCourse, setDetailCourse] = useState<any | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<CourseItem | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        deleted: viewDeleted,
        page: String(page),
        limit: '15',
      });
      if (categoryFilter !== 'All') params.set('category', categoryFilter);
      if (statusFilter !== 'All') params.set('status', statusFilter);
      if (search.trim()) params.set('search', search.trim());

      const [courseRes, staffRes] = await Promise.all([
        apiRequest<{ success: boolean; data: CourseItem[]; pagination?: PaginationMeta }>(
          `/api/courses?${params}`
        ),
        apiRequest<{ success: boolean; data: StaffMember[] }>('/api/staff?deleted=0'),
      ]);
      setCourses(courseRes.data);
      setPagination(courseRes.pagination ?? null);
      setStaff(staffRes.data.filter((s) => s.employmentStatus !== 'Resigned'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load courses.');
    } finally {
      setLoading(false);
    }
  }, [viewDeleted, categoryFilter, statusFilter, search, page]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const openAdd = () => {
    setEditingCourse(null);
    setForm(emptyForm);
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (course: CourseItem) => {
    setEditingCourse(course);
    const currentTrainerIsResigned = Boolean(
      course.trainer &&
        (course.trainer.delete_status === 1 || course.trainer.employmentStatus === 'Resigned')
    );
    setForm({
      courseName: course.courseName,
      category: course.category,
      description: course.description || '',
      price: String(course.price ?? 0),
      startDate: formatDateInput(course.startDate),
      endDate: formatDateInput(course.endDate),
      trainer: currentTrainerIsResigned ? '' : course.trainer?._id || '',
      duration: course.duration || '',
      status: course.status,
    });
    setFormError(null);
    setFormOpen(true);
  };

  const openDetail = async (course: CourseItem) => {
    try {
      const res = await apiRequest<{ success: boolean; data: any }>(
        `/api/courses/${course._id}`
      );
      setDetailCourse(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load course details.');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const priceNum = Number(form.price);
    if (!form.courseName.trim()) {
      setFormError('Course name is required.');
      return;
    }
    if (Number.isNaN(priceNum) || priceNum < 0) {
      setFormError('Course price must be a non-negative INR value.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...form,
        price: priceNum,
        trainer: form.trainer || null,
        startDate: form.startDate || null,
        endDate: form.endDate || null,
      };
      if (editingCourse) {
        await apiRequest(`/api/courses/${editingCourse._id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        setToast({ type: 'success', text: `${form.courseName} updated successfully.` });
      } else {
        await apiRequest('/api/courses', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setToast({ type: 'success', text: `${form.courseName} created successfully.` });
      }
      setFormOpen(false);
      await fetchData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save course.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmToggle = async () => {
    if (!confirmTarget) return;
    setActionLoading(true);
    try {
      if (confirmTarget.delete_status === 0) {
        await apiRequest(`/api/courses/${confirmTarget._id}`, { method: 'DELETE' });
        setToast({ type: 'success', text: `${confirmTarget.courseName} archived.` });
      } else {
        await apiRequest(`/api/courses/${confirmTarget._id}/restore`, { method: 'POST' });
        setToast({ type: 'success', text: `${confirmTarget.courseName} restored.` });
      }
      setConfirmTarget(null);
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Operation failed.');
    } finally {
      setActionLoading(false);
    }
  };

  const columns: Column<CourseItem>[] = [
    {
      key: 'courseId',
      header: 'Course ID',
      sortValue: (c) => c.courseId,
      render: (c) => <span className="font-mono font-medium">{c.courseId}</span>,
    },
    {
      key: 'courseName',
      header: 'Course',
      sortValue: (c) => c.courseName,
      render: (c) => (
        <div>
          <div className="font-medium text-slate-900 dark:text-slate-100">{c.courseName}</div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            {c.category} {c.duration ? `· ${c.duration}` : ''}
          </div>
        </div>
      ),
    },
    {
      key: 'trainer',
      header: 'Trainer',
      sortValue: (c) => c.trainer?.fullName || 'Unassigned',
      render: (c) => (
        <div>
          <span className="text-slate-700 dark:text-slate-300">
            {c.trainer ? `${c.trainer.fullName} (${c.trainer.staffId})` : 'Unassigned'}
          </span>
          {c.needsTrainerReassignment && (
            <div className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 dark:text-amber-400">
              <AlertTriangle className="h-3 w-3 shrink-0" />
              <span>Reassignment Required</span>
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'price',
      header: 'Fee (INR)',
      align: 'right',
      sortValue: (c) => c.price,
      render: (c) => (
        <span className="font-medium tabular-nums">
          {c.price > 0 ? formatINR(c.price) : 'Not set (₹0)'}
        </span>
      ),
    },
    {
      key: 'dates',
      header: 'Schedule',
      render: (c) => (
        <span className="font-mono text-[11px] text-slate-600 dark:text-slate-400 whitespace-nowrap">
          {formatDate(c.startDate)} – {formatDate(c.endDate)}
        </span>
      ),
    },
    {
      key: 'enrolledCount',
      header: 'Enrolled',
      align: 'right',
      sortValue: (c) => c.enrolledCount ?? 0,
      render: (c) => <span className="tabular-nums font-medium">{c.enrolledCount ?? 0}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (c) => c.status,
      render: (c) => <StatusText status={c.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (c) => (
        <div className="inline-flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => openDetail(c)}
            title="View details"
            className="rounded-md p-1.5 text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Eye className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => openEdit(c)}
            title="Edit course"
            className="rounded-md p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Edit3 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setConfirmTarget(c)}
            title={c.delete_status === 0 ? 'Archive course' : 'Restore course'}
            className="rounded-md p-1.5 text-slate-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            {c.delete_status === 0 ? (
              <Archive className="h-3.5 w-3.5" />
            ) : (
              <RotateCcw className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Course Management
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Manage Non-Technical & Technical curriculum, INR pricing, schedules, and trainer assignments
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700 transition-colors cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add Course</span>
        </button>
      </div>

      <Toast toast={toast} onDismiss={() => setToast(null)} />

      {/* Filters Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5">
            {(['0', '1'] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => {
                  setPage(1);
                  setViewDeleted(v);
                }}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  viewDeleted === v
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {v === '0' ? 'Active Courses' : 'Archived Courses'}
              </button>
            ))}
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => {
              setPage(1);
              setCategoryFilter(e.target.value);
            }}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200"
          >
            <option value="All">All Categories</option>
            <option value="Non-Technical">Non-Technical</option>
            <option value="Technical">Technical</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setPage(1);
              setStatusFilter(e.target.value);
            }}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200"
          >
            <option value="All">All Statuses</option>
            <option value="Upcoming">Upcoming</option>
            <option value="Ongoing">Ongoing</option>
            <option value="Completed">Completed</option>
          </select>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search course name or ID..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
          />
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 px-4 py-2.5 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      <DataTable
        data={courses}
        columns={columns}
        rowKey={(c) => c._id}
        loading={loading}
        onRowClick={openDetail}
        emptyState={
          <EmptyState
            icon={BookOpen}
            title="No courses found"
            description="Adjust your filters or add a new course to the catalog."
            action={
              <button
                type="button"
                onClick={openAdd}
                className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700 cursor-pointer"
              >
                Add Course
              </button>
            }
          />
        }
      />

      <Pagination pagination={pagination} onPageChange={setPage} />

      {/* Add/Edit Course Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingCourse ? `Edit ${editingCourse.courseId}` : 'Create New Course'}
        subtitle="Configure curriculum details, INR pricing, batch dates, and trainer."
      >
        {formError && (
          <div className="mb-3 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 px-3 py-2 text-xs text-red-700 dark:text-red-300">
            {formError}
          </div>
        )}
        <form onSubmit={handleSave} className="space-y-3.5 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Course Name *
              </label>
              <input
                type="text"
                value={form.courseName}
                onChange={(e) => setForm({ ...form, courseName: e.target.value })}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
                required
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Category *
              </label>
              <select
                value={form.category}
                onChange={(e) =>
                  setForm({ ...form, category: e.target.value as 'Non-Technical' | 'Technical' })
                }
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
              >
                <option value="Non-Technical">Non-Technical</option>
                <option value="Technical">Technical</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Course Price (₹ INR) *
              </label>
              <input
                type="number"
                min="0"
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100 tabular-nums"
                required
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Duration
              </label>
              <input
                type="text"
                value={form.duration}
                onChange={(e) => setForm({ ...form, duration: e.target.value })}
                placeholder="e.g., 16 Weeks"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Status
              </label>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm({
                    ...form,
                    status: e.target.value as 'Upcoming' | 'Ongoing' | 'Completed',
                  })
                }
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
              >
                <option value="Upcoming">Upcoming</option>
                <option value="Ongoing">Ongoing</option>
                <option value="Completed">Completed</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Start Date
              </label>
              <input
                type="date"
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                End Date
              </label>
              <input
                type="date"
                value={form.endDate}
                onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Assigned Trainer
              </label>
              <select
                value={form.trainer}
                onChange={(e) => setForm({ ...form, trainer: e.target.value })}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
              >
                <option value="">Unassigned</option>
                {staff.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.fullName} ({s.handlingSubject})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
              Course Description
            </label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Saving...' : editingCourse ? 'Update Course' : 'Create Course'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Course Details Modal */}
      <Modal
        open={Boolean(detailCourse)}
        onClose={() => setDetailCourse(null)}
        title={detailCourse ? `${detailCourse.courseId} — ${detailCourse.courseName}` : ''}
        subtitle={detailCourse ? `${detailCourse.category} · ${detailCourse.status}` : ''}
        maxWidthClass="max-w-2xl"
      >
        {detailCourse && (
          <div className="space-y-4 text-xs">
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
              {detailCourse.description || 'No description provided.'}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-3 border-y border-slate-200 dark:border-slate-800">
              <div>
                <div className="text-slate-500 dark:text-slate-400">Course Fee</div>
                <div className="mt-0.5 font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                  {formatINR(detailCourse.price)}
                </div>
              </div>
              <div>
                <div className="text-slate-500 dark:text-slate-400">Assigned Trainer</div>
                <div className="mt-0.5 font-semibold text-slate-900 dark:text-slate-100">
                  {detailCourse.trainer?.fullName ?? 'Unassigned'}
                </div>
              </div>
              <div>
                <div className="text-slate-500 dark:text-slate-400">Start Date</div>
                <div className="mt-0.5 font-mono text-slate-900 dark:text-slate-100">
                  {formatDate(detailCourse.startDate)}
                </div>
              </div>
              <div>
                <div className="text-slate-500 dark:text-slate-400">End Date</div>
                <div className="mt-0.5 font-mono text-slate-900 dark:text-slate-100">
                  {formatDate(detailCourse.endDate)}
                </div>
              </div>
            </div>

            <div>
              <h4 className="font-semibold text-slate-900 dark:text-slate-100 mb-2">
                Enrolled Students ({detailCourse.enrollments?.length || 0})
              </h4>
              {!detailCourse.enrollments || detailCourse.enrollments.length === 0 ? (
                <p className="py-4 text-center text-slate-500 dark:text-slate-400">
                  No students enrolled in this course yet.
                </p>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
                  {detailCourse.enrollments.map((e: any) => (
                    <div
                      key={e._id}
                      className="px-3 py-2 flex items-center justify-between gap-2"
                    >
                      <div>
                        <span className="font-medium text-slate-900 dark:text-slate-100">
                          {e.student?.fullName}
                        </span>
                        <span className="ml-2 font-mono text-slate-500">
                          {e.student?.studentId}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="tabular-nums text-slate-600 dark:text-slate-400">
                          {e.progressPercentage}%
                        </span>
                        <StatusText status={e.completionStatus} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        onClose={() => setConfirmTarget(null)}
        onConfirm={handleConfirmToggle}
        loading={actionLoading}
        tone={confirmTarget?.delete_status === 0 ? 'danger' : 'primary'}
        title={
          confirmTarget?.delete_status === 0 ? 'Archive Course?' : 'Restore Course?'
        }
        message={
          confirmTarget?.delete_status === 0
            ? `Archiving ${confirmTarget?.courseName} hides it from active listings while preserving all historical student enrollments, payments, and attendance.`
            : `Restore ${confirmTarget?.courseName} back to Active Courses?`
        }
        confirmLabel={confirmTarget?.delete_status === 0 ? 'Archive Course' : 'Restore Course'}
      />
    </div>
  );
}
