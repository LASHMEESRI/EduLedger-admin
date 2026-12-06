import {
  Code2,
  Eye,
  Plus,
  Search,
  UserPlus,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { StudentFormModal } from '../components/students/StudentFormModal';
import { type Column, DataTable } from '../components/ui/DataTable';
import { EmptyState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';
import { Pagination } from '../components/ui/Pagination';
import { StatusText } from '../components/ui/StatusBadge';
import { Toast, type ToastMessage } from '../components/ui/Toast';
import { apiRequest } from '../services/api';
import type { CourseItem, PaginationMeta, StudentRecord } from '../types';
import { formatDate, formatINR } from '../utils/formatters';

export function StudentRegistrationPage() {
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const [search, setSearch] = useState('');
  const [courseFilter, setCourseFilter] = useState('');
  const [modeFilter, setModeFilter] = useState('');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [showApiInfo, setShowApiInfo] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<any | null>(null);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        deleted: '0',
        page: String(page),
        limit: '15',
      });
      if (search.trim()) params.set('search', search.trim());
      if (courseFilter) params.set('courseId', courseFilter);
      if (modeFilter) params.set('learningMode', modeFilter);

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
      setError(err instanceof Error ? err.message : 'Failed to load registrations.');
    } finally {
      setLoading(false);
    }
  }, [search, courseFilter, modeFilter, page]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const openDetails = async (student: StudentRecord) => {
    try {
      const res = await apiRequest<{ success: boolean; data: any }>(
        `/api/students/${student._id}`
      );
      setSelectedStudent(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load student details.');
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
      header: 'Student Name',
      sortValue: (s) => s.fullName,
      render: (s) => (
        <div>
          <div className="font-medium text-slate-900 dark:text-slate-100">{s.fullName}</div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            {s.email} · {s.phone}
          </div>
        </div>
      ),
    },
    {
      key: 'course',
      header: 'Selected Course',
      sortValue: (s) => s.course?.courseName || '',
      render: (s) => (
        <div>
          <div>{s.course?.courseName || 'N/A'}</div>
          <div className="text-[11px] text-slate-500 tabular-nums">
            {formatINR(s.paymentSummary?.totalFee)}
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
      key: 'paymentStatus',
      header: 'Payment',
      render: (s) => (
        <StatusText status={s.paymentSummary?.paymentStatus || 'Pending'} />
      ),
    },
    {
      key: 'registrationDate',
      header: 'Registered On',
      sortValue: (s) => s.registrationDate,
      render: (s) => (
        <span className="font-mono text-[11px] text-slate-600 dark:text-slate-400">
          {formatDate(s.registrationDate)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'View',
      align: 'right',
      render: (s) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            openDetails(s);
          }}
          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 cursor-pointer"
        >
          <Eye className="h-3.5 w-3.5" />
          <span>Details</span>
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Student Registration Management
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Incoming student registrations from the public portal and direct admin intake (starts empty by design)
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowApiInfo((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Code2 className="h-3.5 w-3.5" />
            <span>Public API Contract</span>
          </button>
          <button
            type="button"
            onClick={() => setFormOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Student</span>
          </button>
        </div>
      </div>

      <Toast toast={toast} onDismiss={() => setToast(null)} />

      {showApiInfo && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-xs space-y-2">
          <div className="font-semibold text-slate-900 dark:text-slate-100">
            Phase 2 Public Student Website Integration Endpoints
          </div>
          <p className="text-slate-600 dark:text-slate-400">
            External student registration sites can fetch active courses and submit student enrollments directly into MongoDB Atlas using the same unified registration workflow:
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 font-mono text-[11px]">
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3">
              <div className="text-indigo-600 dark:text-indigo-400 font-semibold">
                GET /api/public/courses
              </div>
              <div className="mt-1 text-slate-600 dark:text-slate-400">
                Returns active courses, INR pricing, schedules, and assigned trainers.
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3">
              <div className="text-indigo-600 dark:text-indigo-400 font-semibold">
                POST /api/public/register
              </div>
              <div className="mt-1 text-slate-600 dark:text-slate-400">
                Body: &#123; fullName, email, phone, learningMode, courseId &#125;
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Search & Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={modeFilter}
            onChange={(e) => {
              setPage(1);
              setModeFilter(e.target.value);
            }}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs"
          >
            <option value="">All Modes</option>
            <option value="Online">Online</option>
            <option value="Offline">Offline</option>
          </select>

          <select
            value={courseFilter}
            onChange={(e) => {
              setPage(1);
              setCourseFilter(e.target.value);
            }}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs"
          >
            <option value="">All Courses</option>
            {courses.map((c) => (
              <option key={c._id} value={c._id}>
                {c.courseName}
              </option>
            ))}
          </select>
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
            placeholder="Search name, ID, email, phone..."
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
        onRowClick={openDetails}
        emptyState={
          <EmptyState
            icon={UserPlus}
            title="No student registrations yet"
            description="The Student collection initializes with zero records. New enrollments submitted from the public website or registered here will appear automatically."
            action={
              <button
                type="button"
                onClick={() => setFormOpen(true)}
                className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700 cursor-pointer"
              >
                Add First Student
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
        onSuccess={(msg) => {
          setToast({ type: 'success', text: msg });
          void fetchAll();
        }}
      />

      {/* Student Detail Modal */}
      <Modal
        open={Boolean(selectedStudent)}
        onClose={() => setSelectedStudent(null)}
        title={selectedStudent ? `${selectedStudent.studentId} — ${selectedStudent.fullName}` : ''}
        subtitle={
          selectedStudent
            ? `${selectedStudent.learningMode} · Registered ${formatDate(selectedStudent.registrationDate)}`
            : ''
        }
        maxWidthClass="max-w-2xl"
      >
        {selectedStudent && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 py-3 border-y border-slate-200 dark:border-slate-800">
              <div>
                <div className="text-slate-500">Email</div>
                <div className="mt-0.5 font-medium">{selectedStudent.email}</div>
              </div>
              <div>
                <div className="text-slate-500">Phone</div>
                <div className="mt-0.5 font-medium tabular-nums">{selectedStudent.phone}</div>
              </div>
              <div>
                <div className="text-slate-500">Source</div>
                <div className="mt-0.5 font-medium">{selectedStudent.source}</div>
              </div>
              <div>
                <div className="text-slate-500">Course</div>
                <div className="mt-0.5 font-medium">{selectedStudent.course?.courseName}</div>
              </div>
              <div>
                <div className="text-slate-500">Assigned Trainer</div>
                <div className="mt-0.5 font-medium">
                  {selectedStudent.course?.trainer?.fullName ?? 'Unassigned'}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Attendance</div>
                <div className="mt-0.5 font-semibold tabular-nums">
                  {selectedStudent.attendanceSummary?.percentage ?? 0}% (
                  {selectedStudent.attendanceSummary?.present ?? 0}/
                  {selectedStudent.attendanceSummary?.total ?? 0})
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-1.5">
                <div className="font-semibold">Fee & Payment Summary</div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Total Fee</span>
                  <span className="tabular-nums font-medium">
                    {formatINR(selectedStudent.paymentSummary?.totalFee)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Amount Paid</span>
                  <span className="tabular-nums font-medium text-emerald-600 dark:text-emerald-400">
                    {formatINR(selectedStudent.paymentSummary?.amountPaid)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Balance</span>
                  <span className="tabular-nums font-medium text-amber-600 dark:text-amber-400">
                    {formatINR(selectedStudent.paymentSummary?.balanceAmount)}
                  </span>
                </div>
                <div className="pt-1 flex justify-between items-center">
                  <span className="text-slate-500">Status</span>
                  <StatusText status={selectedStudent.paymentSummary?.paymentStatus || 'Pending'} />
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-2">
                <div className="font-semibold">Course Completion Progress</div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Status</span>
                  <StatusText
                    status={selectedStudent.enrollment?.completionStatus || 'Not Started'}
                  />
                </div>
                <div>
                  <div className="flex justify-between mb-1">
                    <span className="text-slate-500">Progress</span>
                    <span className="tabular-nums font-medium">
                      {selectedStudent.enrollment?.progressPercentage ?? 0}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-indigo-600"
                      style={{
                        width: `${selectedStudent.enrollment?.progressPercentage ?? 0}%`,
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
