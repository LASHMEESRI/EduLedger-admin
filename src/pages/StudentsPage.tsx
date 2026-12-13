import {
  Archive,
  Edit3,
  Eye,
  Plus,
  RotateCcw,
  Search,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { StudentFormModal } from '../components/students/StudentFormModal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { type Column, DataTable } from '../components/ui/DataTable';
import { EmptyState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';
import { Pagination } from '../components/ui/Pagination';
import { StatusText } from '../components/ui/StatusBadge';
import { Toast, type ToastMessage } from '../components/ui/Toast';
import { apiRequest } from '../services/api';
import type { CourseItem, PaginationMeta, StudentRecord } from '../types';
import { formatDate, formatINR } from '../utils/formatters';

export function StudentsPage() {
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const [tab, setTab] = useState<'all' | 'Online' | 'Offline' | 'archived'>('all');
  const [courseFilter, setCourseFilter] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<StudentRecord | null>(null);
  const [detail, setDetail] = useState<any | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<StudentRecord | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const fetchStudents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      params.set('deleted', tab === 'archived' ? '1' : '0');
      params.set('page', String(page));
      params.set('limit', '15');
      if (tab === 'Online' || tab === 'Offline') params.set('learningMode', tab);
      if (courseFilter) params.set('courseId', courseFilter);
      if (paymentFilter) params.set('paymentStatus', paymentFilter);
      if (search.trim()) params.set('search', search.trim());

      const [stRes, crsRes] = await Promise.all([
        apiRequest<{ success: boolean; data: StudentRecord[]; pagination: PaginationMeta }>(
          `/api/students?${params}`
        ),
        apiRequest<{ success: boolean; data: CourseItem[] }>('/api/courses?deleted=0'),
      ]);
      setStudents(stRes.data);
      setPagination(stRes.pagination ?? null);
      setCourses(crsRes.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load students.');
    } finally {
      setLoading(false);
    }
  }, [tab, courseFilter, paymentFilter, search, page]);

  useEffect(() => {
    fetchStudents();
  }, [fetchStudents]);

  const handleFilterChange = (setter: () => void) => {
    setPage(1);
    setter();
  };

  const openAddModal = () => {
    setEditingStudent(null);
    setFormOpen(true);
  };

  const openEditModal = (s: StudentRecord) => {
    setEditingStudent(s);
    setFormOpen(true);
  };

  const openDetail = async (s: StudentRecord) => {
    try {
      const res = await apiRequest<{ success: boolean; data: any }>(
        `/api/students/${s._id}`
      );
      setDetail(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load student details.');
    }
  };

  const handleConfirmToggle = async () => {
    if (!confirmTarget) return;
    setActionLoading(true);
    try {
      if (confirmTarget.delete_status === 0) {
        await apiRequest(`/api/students/${confirmTarget._id}`, { method: 'DELETE' });
        setToast({
          type: 'success',
          text: `${confirmTarget.fullName} archived. Financial and attendance records preserved.`,
        });
      } else {
        await apiRequest(`/api/students/${confirmTarget._id}/restore`, { method: 'POST' });
        setToast({
          type: 'success',
          text: `${confirmTarget.fullName} restored to active students.`,
        });
      }
      setConfirmTarget(null);
      await fetchStudents();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Operation failed.');
    } finally {
      setActionLoading(false);
    }
  };

  const columns: Column<StudentRecord>[] = [
    {
      key: 'studentId',
      header: 'Student ID',
      sortValue: (s) => s.studentId,
      render: (s) => <span className="font-mono font-medium">{s.studentId}</span>,
    },
    {
      key: 'fullName',
      header: 'Student',
      sortValue: (s) => s.fullName,
      render: (s) => (
        <div>
          <div className="font-medium text-slate-900 dark:text-slate-100">{s.fullName}</div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            {s.phone} · {s.email}
          </div>
        </div>
      ),
    },
    {
      key: 'learningMode',
      header: 'Mode',
      sortValue: (s) => s.learningMode,
      render: (s) => <StatusText status={s.learningMode} />,
    },
    {
      key: 'course',
      header: 'Course & Trainer',
      render: (s) => (
        <div>
          <div>{s.course?.courseName || 'N/A'}</div>
          <div className="text-[11px] text-slate-500">
            Trainer: {s.course?.trainer?.fullName || 'Unassigned'}
          </div>
        </div>
      ),
    },
    {
      key: 'payment',
      header: 'Fee Status',
      render: (s) => (
        <div>
          <StatusText status={s.paymentSummary?.paymentStatus || 'Pending'} />
          <div className="text-[11px] text-slate-500 tabular-nums">
            Bal: {formatINR(s.paymentSummary?.balanceAmount)}
          </div>
        </div>
      ),
    },
    {
      key: 'attendance',
      header: 'Attendance',
      align: 'right',
      render: (s) => (
        <span className="tabular-nums font-medium">
          {s.attendanceSummary?.percentage ?? 0}%
        </span>
      ),
    },
    {
      key: 'progress',
      header: 'Completion',
      render: (s) => (
        <div className="min-w-[110px]">
          <StatusText status={s.enrollment?.completionStatus || 'Not Started'} />
          <div className="text-[11px] text-slate-500 tabular-nums">
            {s.enrollment?.progressPercentage ?? 0}%
          </div>
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (s) => (
        <div className="inline-flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => openDetail(s)}
            title="View student profile"
            className="rounded-md p-1.5 text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Eye className="h-3.5 w-3.5" />
          </button>
          {s.delete_status === 0 && (
            <button
              type="button"
              onClick={() => openEditModal(s)}
              title="Edit student details"
              className="rounded-md p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Edit3 className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setConfirmTarget(s)}
            title={s.delete_status === 0 ? 'Archive student' : 'Restore student'}
            className="rounded-md p-1.5 text-slate-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            {s.delete_status === 0 ? (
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
            Student Management
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Categorized directory for Online and Offline learners with fee, attendance, and completion insights
          </p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700 transition-colors cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add Student</span>
        </button>
      </div>

      <Toast toast={toast} onDismiss={() => setToast(null)} />

      {/* Category Tabs + Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5">
            {(
              [
                { id: 'all', label: 'All Students' },
                { id: 'Online', label: 'Online Students' },
                { id: 'Offline', label: 'Offline Students' },
                { id: 'archived', label: 'Archived' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleFilterChange(() => setTab(item.id))}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  tab === item.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <select
            value={courseFilter}
            onChange={(e) => handleFilterChange(() => setCourseFilter(e.target.value))}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs"
          >
            <option value="">All Courses</option>
            {courses.map((c) => (
              <option key={c._id} value={c._id}>
                {c.courseName}
              </option>
            ))}
          </select>

          <select
            value={paymentFilter}
            onChange={(e) => handleFilterChange(() => setPaymentFilter(e.target.value))}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs"
          >
            <option value="">All Payment Statuses</option>
            <option value="Paid">Paid</option>
            <option value="Partially Paid">Partially Paid</option>
            <option value="Pending">Pending</option>
          </select>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => handleFilterChange(() => setSearch(e.target.value))}
            placeholder="Search name, ID, phone..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:border-indigo-500"
          />
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 px-4 py-2.5 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      <DataTable
        data={students}
        columns={columns}
        rowKey={(s) => s._id}
        loading={loading}
        onRowClick={openDetail}
        emptyState={
          <EmptyState
            icon={Users}
            title="No students match the current view"
            description="Register a student directly or adjust your filters."
            action={
              <button
                type="button"
                onClick={openAddModal}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Student</span>
              </button>
            }
          />
        }
      />

      <Pagination pagination={pagination} onPageChange={setPage} />

      <StudentFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        courses={courses}
        editingStudent={editingStudent}
        onSuccess={(msg) => {
          setToast({ type: 'success', text: msg });
          void fetchStudents();
        }}
      />

      {/* Full Student Profile Modal */}
      <Modal
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail ? `${detail.studentId} — ${detail.fullName}` : ''}
        subtitle={
          detail
            ? `${detail.learningMode} Mode · ${detail.course?.courseName || ''} · ${detail.source}`
            : ''
        }
        maxWidthClass="max-w-2xl"
      >
        {detail && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 py-3 border-y border-slate-200 dark:border-slate-800">
              <div>
                <div className="text-slate-500">Email</div>
                <div className="mt-0.5 font-medium break-all">{detail.email}</div>
              </div>
              <div>
                <div className="text-slate-500">Phone</div>
                <div className="mt-0.5 font-medium tabular-nums">{detail.phone}</div>
              </div>
              <div>
                <div className="text-slate-500">Assigned Trainer</div>
                <div className="mt-0.5 font-medium">
                  {detail.course?.trainer?.fullName || 'Unassigned'}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Registration Date</div>
                <div className="mt-0.5 font-mono">{formatDate(detail.registrationDate)}</div>
              </div>
              <div>
                <div className="text-slate-500">Enrollment Date</div>
                <div className="mt-0.5 font-mono">
                  {formatDate(detail.enrollmentDate || detail.enrollment?.enrolledAt || detail.registrationDate)}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Address</div>
                <div className="mt-0.5 font-medium">{detail.address || 'Not provided'}</div>
              </div>
            </div>

            {detail.notes && (
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 p-3">
                <div className="font-semibold text-slate-700 dark:text-slate-300 mb-1">Notes</div>
                <p className="text-slate-600 dark:text-slate-400">{detail.notes}</p>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-lg border border-slate-200 dark:border-slate-800 p-3">
              <div>
                <div className="text-slate-500">Total Course Fee</div>
                <div className="mt-0.5 font-semibold tabular-nums">
                  {formatINR(detail.paymentSummary?.totalFee)}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Amount Paid</div>
                <div className="mt-0.5 font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {formatINR(detail.paymentSummary?.amountPaid)}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Remaining Balance</div>
                <div className="mt-0.5 font-semibold tabular-nums text-amber-600 dark:text-amber-400">
                  {formatINR(detail.paymentSummary?.balanceAmount)}
                </div>
              </div>
            </div>

            <div>
              <h4 className="font-semibold mb-2">Payment History ({detail.payments?.length || 0})</h4>
              {!detail.payments || detail.payments.length === 0 ? (
                <p className="text-slate-500">No payments recorded yet.</p>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
                  {detail.payments.map((p: any) => (
                    <div key={p._id} className="px-3 py-2 flex items-center justify-between">
                      <div>
                        <span className="font-mono font-medium">{p.paymentId}</span>
                        <span className="ml-2 text-slate-500">
                          {p.paymentMethod} · {formatDate(p.paymentDate)}
                        </span>
                      </div>
                      <span className="font-semibold tabular-nums">
                        {formatINR(p.amountPaid)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h4 className="font-semibold mb-2">
                Recent Attendance ({detail.attendance?.length || 0})
              </h4>
              {!detail.attendance || detail.attendance.length === 0 ? (
                <p className="text-slate-500">No attendance logs yet.</p>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg max-h-40 overflow-y-auto">
                  {detail.attendance.slice(0, 15).map((a: any) => (
                    <div key={a._id} className="px-3 py-2 flex items-center justify-between">
                      <span className="font-mono">{a.date}</span>
                      <div className="flex items-center gap-3">
                        <span className="text-slate-500">{a.markingMethod}</span>
                        <StatusText status={a.status} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {detail.delete_status === 0 && (
              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    const current = detail;
                    setDetail(null);
                    openEditModal(current);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  <span>Edit Student</span>
                </button>
              </div>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        onClose={() => setConfirmTarget(null)}
        onConfirm={handleConfirmToggle}
        loading={actionLoading}
        tone={confirmTarget?.delete_status === 0 ? 'danger' : 'primary'}
        title={confirmTarget?.delete_status === 0 ? 'Archive Student?' : 'Restore Student?'}
        message={
          confirmTarget?.delete_status === 0
            ? `Archive ${confirmTarget?.fullName} (delete_status = 1)? Financial and attendance history will remain intact.`
            : `Restore ${confirmTarget?.fullName} to active students?`
        }
        confirmLabel={confirmTarget?.delete_status === 0 ? 'Archive' : 'Restore'}
      />
    </div>
  );
}
