import {
  CalendarCheck,
  Check,
  Code2,
  Save,
  Search,
  Wifi,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { type Column, DataTable } from '../components/ui/DataTable';
import { EmptyState } from '../components/ui/EmptyState';
import { Pagination } from '../components/ui/Pagination';
import { StatusText } from '../components/ui/StatusBadge';
import { apiRequest } from '../services/api';
import type { CourseItem, PaginationMeta } from '../types';
import { formatDateInput, formatDateTime } from '../utils/formatters';

interface SheetRow {
  studentId: string;
  studentObjectId: string;
  fullName: string;
  email: string;
  phone: string;
  status: 'Present' | 'Absent' | null;
  remarks: string;
}

export function StudentAttendancePage() {
  const [tab, setTab] = useState<'offline' | 'online' | 'reports'>('offline');
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [selectedDate, setSelectedDate] = useState(formatDateInput(new Date()));
  const [selectedMonth, setSelectedMonth] = useState(new Date().toISOString().slice(0, 7));

  const [sheet, setSheet] = useState<SheetRow[]>([]);
  const [sheetLoading, setSheetLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [logs, setLogs] = useState<any[]>([]);
  const [logsPagination, setLogsPagination] = useState<PaginationMeta | null>(null);
  const [logSearch, setLogSearch] = useState('');
  const [logPage, setLogPage] = useState(1);
  const [logsLoading, setLogsLoading] = useState(false);

  useEffect(() => {
    apiRequest<{ success: boolean; data: CourseItem[] }>('/api/courses?deleted=0')
      .then((res) => {
        setCourses(res.data);
        if (res.data.length > 0) setSelectedCourseId(res.data[0]._id);
      })
      .catch((err) => setError(err.message));
  }, []);

  const loadOfflineSheet = useCallback(async () => {
    if (!selectedCourseId || !selectedDate) return;
    setSheetLoading(true);
    setError(null);
    setFeedback(null);
    try {
      const params = new URLSearchParams({
        courseId: selectedCourseId,
        date: selectedDate,
      });
      const res = await apiRequest<{ success: boolean; data: SheetRow[] }>(
        `/api/attendance/students/offline-sheet?${params}`
      );
      setSheet(
        res.data.map((r) => ({
          ...r,
          status: r.status ?? 'Present',
        }))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load offline sheet.');
    } finally {
      setSheetLoading(false);
    }
  }, [selectedCourseId, selectedDate]);

  const loadLogs = useCallback(async () => {
    setLogsLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: String(logPage),
        limit: '20',
      });
      if (tab === 'online') {
        params.set('learningMode', 'Online');
      }
      if (selectedCourseId && tab === 'reports') {
        params.set('courseId', selectedCourseId);
      }
      if (selectedMonth) {
        params.set('month', selectedMonth);
      }
      if (logSearch.trim()) {
        params.set('search', logSearch.trim());
      }
      const res = await apiRequest<{
        success: boolean;
        data: any[];
        pagination?: PaginationMeta;
      }>(`/api/attendance/students?${params}`);
      setLogs(res.data);
      setLogsPagination(res.pagination ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load attendance logs.');
    } finally {
      setLogsLoading(false);
    }
  }, [tab, selectedCourseId, selectedMonth, logSearch, logPage]);

  useEffect(() => {
    if (tab === 'offline') {
      loadOfflineSheet();
    } else {
      loadLogs();
    }
  }, [tab, loadOfflineSheet, loadLogs]);

  const updateRowStatus = (studentObjectId: string, status: 'Present' | 'Absent') => {
    setSheet((prev) =>
      prev.map((r) => (r.studentObjectId === studentObjectId ? { ...r, status } : r))
    );
  };

  const updateRowRemarks = (studentObjectId: string, remarks: string) => {
    setSheet((prev) =>
      prev.map((r) => (r.studentObjectId === studentObjectId ? { ...r, remarks } : r))
    );
  };

  const handleSaveOffline = async () => {
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await apiRequest<{ success: boolean; message: string }>(
        '/api/attendance/students/offline',
        {
          method: 'POST',
          body: JSON.stringify({
            courseId: selectedCourseId,
            date: selectedDate,
            entries: sheet.map((r) => ({
              studentId: r.studentObjectId,
              status: r.status || 'Present',
              remarks: r.remarks,
            })),
          }),
        }
      );
      setFeedback(res.message);
      await loadOfflineSheet();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save attendance.');
    } finally {
      setSaving(false);
    }
  };

  const logColumns: Column<any>[] = [
    {
      key: 'date',
      header: 'Date',
      sortValue: (a) => a.date,
      render: (a) => <span className="font-mono font-medium">{a.date}</span>,
    },
    {
      key: 'student',
      header: 'Student',
      sortValue: (a) => a.student?.fullName || '',
      render: (a) => (
        <div>
          <div className="font-medium">{a.student?.fullName}</div>
          <div className="text-[11px] font-mono text-slate-500">{a.student?.studentId}</div>
        </div>
      ),
    },
    {
      key: 'course',
      header: 'Course',
      render: (a) => <span>{a.course?.courseName}</span>,
    },
    {
      key: 'learningMode',
      header: 'Mode',
      render: (a) => <StatusText status={a.learningMode} />,
    },
    {
      key: 'markingMethod',
      header: 'Marking Method',
      render: (a) => <StatusText status={a.markingMethod} />,
    },
    {
      key: 'loginTimestamp',
      header: 'Timestamp',
      render: (a) => (
        <span className="font-mono text-[11px] text-slate-500">
          {a.loginTimestamp ? formatDateTime(a.loginTimestamp) : formatDateTime(a.updatedAt)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (a) => <StatusText status={a.status} />,
    },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
          Student Attendance Management
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Manual marking for Offline batches and deduplicated auto-login tracking for Online students
        </p>
      </div>

      <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 p-0.5">
        {(
          [
            { id: 'offline', label: 'Offline Manual Marking' },
            { id: 'online', label: 'Online Auto-Login Logs' },
            { id: 'reports', label: 'Daily & Monthly Reports' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              tab === item.id
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 px-4 py-2.5 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}
      {feedback && (
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-2.5 text-xs text-emerald-700 dark:text-emerald-300">
          {feedback}
        </div>
      )}

      {tab === 'offline' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-xs">
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Course
                </label>
                <select
                  value={selectedCourseId}
                  onChange={(e) => setSelectedCourseId(e.target.value)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                >
                  {courses.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.courseName} ({c.courseId})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Attendance Date
                </label>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                />
              </div>
            </div>

            {sheet.length > 0 && (
              <button
                type="button"
                onClick={handleSaveOffline}
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{saving ? 'Saving...' : 'Save Attendance'}</span>
              </button>
            )}
          </div>

          {sheetLoading ? (
            <div className="h-44 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />
          ) : sheet.length === 0 ? (
            <EmptyState
              icon={CalendarCheck}
              title="No offline students enrolled in this course"
              description="Offline students enrolled in the selected course will appear here for daily Present/Absent marking."
            />
          ) : (
            <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
                      <th className="px-4 py-2.5 font-semibold">Student ID</th>
                      <th className="px-4 py-2.5 font-semibold">Full Name</th>
                      <th className="px-4 py-2.5 font-semibold">Status</th>
                      <th className="px-4 py-2.5 font-semibold">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {sheet.map((row) => (
                      <tr key={row.studentObjectId} className="h-12">
                        <td className="px-4 py-2 font-mono font-medium">{row.studentId}</td>
                        <td className="px-4 py-2">
                          <div className="font-medium">{row.fullName}</div>
                          <div className="text-[11px] text-slate-500">{row.phone}</div>
                        </td>
                        <td className="px-4 py-2">
                          <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-950">
                            <button
                              type="button"
                              onClick={() => updateRowStatus(row.studentObjectId, 'Present')}
                              className={`inline-flex items-center gap-1 rounded-md px-3 py-1 font-medium transition-colors cursor-pointer ${
                                row.status === 'Present'
                                  ? 'bg-emerald-600 text-white'
                                  : 'text-slate-600 dark:text-slate-400'
                              }`}
                            >
                              <Check className="h-3 w-3" />
                              <span>Present</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => updateRowStatus(row.studentObjectId, 'Absent')}
                              className={`inline-flex items-center gap-1 rounded-md px-3 py-1 font-medium transition-colors cursor-pointer ${
                                row.status === 'Absent'
                                  ? 'bg-red-600 text-white'
                                  : 'text-slate-600 dark:text-slate-400'
                              }`}
                            >
                              <X className="h-3 w-3" />
                              <span>Absent</span>
                            </button>
                          </div>
                        </td>
                        <td className="px-4 py-2">
                          <input
                            type="text"
                            value={row.remarks}
                            onChange={(e) => updateRowRemarks(row.studentObjectId, e.target.value)}
                            placeholder="Optional note"
                            className="w-full max-w-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1 text-xs"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'online' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-xs space-y-2">
            <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-slate-100">
              <Code2 className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              <span>Online Auto-Login Attendance Integration</span>
            </div>
            <p className="text-slate-600 dark:text-slate-400">
              When an Online student logs into the public learning website, the portal invokes{' '}
              <span className="font-mono text-indigo-600 dark:text-indigo-400">
                POST /api/public/attendance/login
              </span>{' '}
              with <span className="font-mono">&#123; studentId, email, sessionId &#125;</span>. A unique{' '}
              <span className="font-mono">(student, course, date)</span> database index prevents duplicate records on page refreshes.
            </p>
          </div>

          <DataTable
            data={logs}
            columns={logColumns}
            rowKey={(a) => a._id}
            loading={logsLoading}
            emptyState={
              <EmptyState
                icon={Wifi}
                title="No online login attendance records yet"
                description="Auto-recorded online attendance sessions will appear here once online students sign into the public learning platform."
              />
            }
          />
          <Pagination pagination={logsPagination} onPageChange={setLogPage} />
        </div>
      )}

      {tab === 'reports' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-xs">
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Month
                </label>
                <input
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => {
                    setLogPage(1);
                    setSelectedMonth(e.target.value);
                  }}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Course Filter
                </label>
                <select
                  value={selectedCourseId}
                  onChange={(e) => {
                    setLogPage(1);
                    setSelectedCourseId(e.target.value);
                  }}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                >
                  <option value="">All Courses</option>
                  {courses.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.courseName}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={logSearch}
                onChange={(e) => {
                  setLogPage(1);
                  setLogSearch(e.target.value);
                }}
                placeholder="Search student or course..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-8 pr-3 py-2 text-xs focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <DataTable
            data={logs}
            columns={logColumns}
            rowKey={(a) => a._id}
            loading={logsLoading}
            emptyState={
              <EmptyState
                icon={CalendarCheck}
                title="No attendance records for selected month"
                description="Select another month or record daily offline/online attendance."
              />
            }
          />
          <Pagination pagination={logsPagination} onPageChange={setLogPage} />
        </div>
      )}
    </div>
  );
}
