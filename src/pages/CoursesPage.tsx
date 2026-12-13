import {
  AlertTriangle,
  Archive,
  BookOpen,
  Edit3,
  Eye,
  Layers,
  Plus,
  RotateCcw,
  Search,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CourseBuilder } from '../components/courses/CourseBuilder';
import { CourseDetailModal } from '../components/courses/CourseDetailModal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { type Column, DataTable } from '../components/ui/DataTable';
import { EmptyState } from '../components/ui/EmptyState';
import { Pagination } from '../components/ui/Pagination';
import { StatusText } from '../components/ui/StatusBadge';
import { Toast, type ToastMessage } from '../components/ui/Toast';
import { apiRequest } from '../services/api';
import type { CourseItem, PaginationMeta, StaffMember } from '../types';
import { formatINR } from '../utils/formatters';

export function CoursesPage() {
  const navigate = useNavigate();
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const [categoryFilter, setCategoryFilter] = useState('All');
  const [trackFilter, setTrackFilter] = useState('All');
  const [difficultyFilter, setDifficultyFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [viewDeleted, setViewDeleted] = useState<'0' | '1'>('0');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [builderMode, setBuilderMode] = useState<'closed' | 'create' | 'edit'>('closed');
  const [editingCourse, setEditingCourse] = useState<CourseItem | null>(null);

  const [detailCourse, setDetailCourse] = useState<any | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<CourseItem | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const effectiveDeleted = statusFilter === 'Archived' ? '1' : viewDeleted;
      const params = new URLSearchParams({
        deleted: effectiveDeleted,
        page: String(page),
        limit: '15',
      });
      if (categoryFilter !== 'All') params.set('category', categoryFilter);
      if (trackFilter !== 'All') params.set('track', trackFilter);
      if (difficultyFilter !== 'All') params.set('difficulty', difficultyFilter);
      if (statusFilter !== 'All' && statusFilter !== 'Archived') params.set('status', statusFilter);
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
  }, [viewDeleted, categoryFilter, trackFilter, difficultyFilter, statusFilter, search, page]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const openAdd = () => {
    setEditingCourse(null);
    setBuilderMode('create');
  };

  const openEdit = (course: CourseItem) => {
    setEditingCourse(course);
    setBuilderMode('edit');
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

  const handleConfirmToggle = async () => {
    if (!confirmTarget) return;
    setActionLoading(true);
    try {
      if (confirmTarget.delete_status === 0) {
        await apiRequest(`/api/courses/${confirmTarget._id}/archive`, { method: 'POST' });
        setToast({
          type: 'success',
          text: `${confirmTarget.courseName} archived and hidden from LearnSphere User.`,
        });
      } else {
        const res = await apiRequest<{ success: boolean; message?: string }>(
          `/api/courses/${confirmTarget._id}/restore`,
          { method: 'POST' }
        );
        setToast({
          type: 'success',
          text: res.message || `${confirmTarget.courseName} restored.`,
        });
      }
      setConfirmTarget(null);
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Operation failed.');
    } finally {
      setActionLoading(false);
    }
  };

  const hasActiveFilters =
    categoryFilter !== 'All' ||
    trackFilter !== 'All' ||
    difficultyFilter !== 'All' ||
    statusFilter !== 'All' ||
    search.trim() !== '';

  const resetFilters = () => {
    setPage(1);
    setCategoryFilter('All');
    setTrackFilter('All');
    setDifficultyFilter('All');
    setStatusFilter('All');
    setSearch('');
  };

  if (builderMode !== 'closed') {
    return (
      <CourseBuilder
        editingCourse={editingCourse}
        staff={staff}
        onCancel={() => {
          setBuilderMode('closed');
          setEditingCourse(null);
        }}
        onSaved={async (message) => {
          setBuilderMode('closed');
          setEditingCourse(null);
          setToast({ type: 'success', text: message });
          await fetchData();
        }}
      />
    );
  }

  const columns: Column<CourseItem>[] = [
    {
      key: 'courseId',
      header: 'Course ID',
      sortValue: (c) => c.courseId,
      render: (c) => <span className="font-mono font-medium">{c.courseId}</span>,
    },
    {
      key: 'courseName',
      header: 'Course & Track',
      sortValue: (c) => c.courseName,
      render: (c) => (
        <div className="min-w-0">
          <div className="font-medium text-slate-900 dark:text-slate-100">{c.courseName}</div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            {c.category} · {c.track || 'Foundation Skills'} · {c.difficulty || 'Beginner'}
            {c.duration ? ` · ${c.duration}` : ''}
          </div>
        </div>
      ),
    },
    {
      key: 'instructor',
      header: 'Instructor',
      sortValue: (c) => c.instructorName || c.trainer?.fullName || 'Unassigned',
      render: (c) => (
        <div>
          <span className="text-slate-700 dark:text-slate-300">
            {c.instructorName || c.trainer?.fullName || 'Unassigned'}
          </span>
          {(c.instructorRole || c.trainer?.staffId) && (
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {c.instructorRole || c.trainer?.staffId}
            </div>
          )}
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
      key: 'curriculum',
      header: 'Curriculum',
      sortValue: (c) => c.moduleCount ?? c.modules?.length ?? 0,
      render: (c) => {
        const modCount = c.moduleCount ?? c.modules?.length ?? 0;
        const topCount =
          c.topicCount ??
          (c.modules?.reduce((acc, m) => acc + (m.topics?.length || 0), 0) || 0);
        const quizCount = c.quizCount ?? c.quiz?.length ?? 0;
        return (
          <div className="space-y-0.5">
            <span className="text-xs text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
              {modCount} {modCount === 1 ? 'Module' : 'Modules'} · {topCount}{' '}
              {topCount === 1 ? 'Topic' : 'Topics'}
            </span>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {quizCount}/10 Quiz · {c.isPublished ? 'Published' : 'Draft'}
            </div>
          </div>
        );
      },
    },
    {
      key: 'price',
      header: 'Fee (INR)',
      align: 'right',
      sortValue: (c) => c.price,
      render: (c) => (
        <span className="font-medium tabular-nums">
          {c.price > 0 ? formatINR(c.price) : 'Free (₹0)'}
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
            onClick={() => navigate(`/courses/${c._id}/content`)}
            title="Manage Content (Modules, Video & 10-MCQ Quiz)"
            className="inline-flex items-center gap-1 rounded-md border border-indigo-200 dark:border-indigo-800/70 bg-indigo-50/70 dark:bg-indigo-950/40 px-2 py-1 text-[11px] font-medium text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 cursor-pointer whitespace-nowrap"
          >
            <Layers className="h-3 w-3" />
            <span>Manage Content</span>
          </button>
          <button
            type="button"
            onClick={() => openDetail(c)}
            title="View full course details"
            className="rounded-md p-1.5 text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Eye className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => openEdit(c)}
            title="Edit course details"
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
            Create and manage LearnSphere User courses, nested modules, topics, study notes, key concepts, and practical examples
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add Course</span>
        </button>
      </div>

      <Toast toast={toast} onDismiss={() => setToast(null)} />

      {/* Filters Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5">
            {(['0', '1'] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => {
                  setPage(1);
                  setViewDeleted(v);
                  if (v === '0' && statusFilter === 'Archived') setStatusFilter('All');
                  if (v === '1') setStatusFilter('All');
                }}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  (statusFilter === 'Archived' ? '1' : viewDeleted) === v
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {v === '0' ? 'Active Courses' : 'Archived Courses'}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
              placeholder="Search course title, ID, or track..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => {
              setPage(1);
              setCategoryFilter(e.target.value);
            }}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200"
          >
            <option value="All">All Categories</option>
            <option value="Technical">Technical</option>
            <option value="Non-Technical">Non-Technical</option>
          </select>

          <select
            value={trackFilter}
            onChange={(e) => {
              setPage(1);
              setTrackFilter(e.target.value);
            }}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200"
          >
            <option value="All">All Tracks</option>
            <option value="Coding Classes">Coding Classes</option>
            <option value="Spoken English">Spoken English</option>
            <option value="Technology Training">Technology Training</option>
            <option value="Foundation Skills">Foundation Skills</option>
          </select>

          <select
            value={difficultyFilter}
            onChange={(e) => {
              setPage(1);
              setDifficultyFilter(e.target.value);
            }}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200"
          >
            <option value="All">All Difficulties</option>
            <option value="Beginner">Beginner</option>
            <option value="Intermediate">Intermediate</option>
            <option value="Advanced">Advanced</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setPage(1);
              const nextStatus = e.target.value;
              setStatusFilter(nextStatus);
              if (nextStatus === 'Archived') setViewDeleted('1');
            }}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200"
          >
            <option value="All">All Statuses</option>
            <option value="Upcoming">Upcoming</option>
            <option value="Ongoing">Ongoing</option>
            <option value="Completed">Completed</option>
            <option value="Archived">Archived</option>
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              Reset Filters
            </button>
          )}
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
            title={viewDeleted === '1' ? 'No archived courses' : 'No courses found'}
            description={
              viewDeleted === '1'
                ? 'Archived courses appear here and remain hidden from the public LearnSphere User API.'
                : 'Adjust your search/filters or create a new LearnSphere course with modules and topics.'
            }
            action={
              viewDeleted === '0' ? (
                <button
                  type="button"
                  onClick={openAdd}
                  className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700 cursor-pointer"
                >
                  Add Course
                </button>
              ) : undefined
            }
          />
        }
      />

      <Pagination pagination={pagination} onPageChange={setPage} />

      <CourseDetailModal
        course={detailCourse}
        onClose={() => setDetailCourse(null)}
        onEdit={openEdit}
      />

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
            ? `Archiving "${confirmTarget?.courseName}" sets its status to Archived and hides it from the public LearnSphere User catalogue while preserving all student enrollments, payments, and attendance.`
            : `Restore "${confirmTarget?.courseName}" back to Active Courses and make it eligible for the public LearnSphere User catalogue again?`
        }
        confirmLabel={confirmTarget?.delete_status === 0 ? 'Archive Course' : 'Restore Course'}
      />
    </div>
  );
}
