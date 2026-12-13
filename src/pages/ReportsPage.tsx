import { BarChart3, Download, Filter } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { type Column, DataTable } from '../components/ui/DataTable';
import { EmptyState } from '../components/ui/EmptyState';
import { KpiCard } from '../components/ui/KpiCard';
import { StatusText } from '../components/ui/StatusBadge';
import { apiRequest } from '../services/api';
import type { CourseItem } from '../types';
import { exportToCsv, formatDate, formatINR } from '../utils/formatters';

type ReportTab =
  | 'registrations'
  | 'courses'
  | 'modes'
  | 'studentAttendance'
  | 'staffAttendance'
  | 'payments'
  | 'pendingFees'
  | 'completion';

const reportTabs: Array<{ id: ReportTab; label: string }> = [
  { id: 'registrations', label: 'Registrations' },
  { id: 'courses', label: 'Course Enrollment' },
  { id: 'modes', label: 'Online vs Offline' },
  { id: 'studentAttendance', label: 'Student Attendance' },
  { id: 'staffAttendance', label: 'Staff Attendance' },
  { id: 'payments', label: 'Payment Collection' },
  { id: 'pendingFees', label: 'Pending Fees' },
  { id: 'completion', label: 'Course Completion' },
];

export function ReportsPage() {
  const [activeTab, setActiveTab] = useState<ReportTab>('registrations');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [courseId, setCourseId] = useState('');
  const [courses, setCourses] = useState<CourseItem[]>([]);

  const [report, setReport] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<{ success: boolean; data: CourseItem[] }>('/api/courses?deleted=0')
      .then((res) => setCourses(res.data))
      .catch(() => {});
  }, []);

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (startDate) params.set('startDate', startDate);
      if (endDate) params.set('endDate', endDate);
      if (courseId) params.set('courseId', courseId);

      const res = await apiRequest<{ success: boolean; data: any }>(
        `/api/reports?${params}`
      );
      setReport(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load reports.');
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, courseId]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const handleDownloadCsv = () => {
    if (!report) return;
    const stamp = new Date().toISOString().slice(0, 10);

    switch (activeTab) {
      case 'registrations':
        exportToCsv(
          `learnsphere-registrations-${stamp}.csv`,
          ['Student ID', 'Full Name', 'Email', 'Phone', 'Mode', 'Course', 'Date'],
          report.registrations.map((r: any) => [
            r.studentId,
            r.fullName,
            r.email,
            r.phone,
            r.learningMode,
            r.course?.courseName || '',
            formatDate(r.registrationDate),
          ])
        );
        break;
      case 'courses':
        exportToCsv(
          `learnsphere-course-enrollments-${stamp}.csv`,
          ['Course ID', 'Course Name', 'Category', 'Trainer', 'Total', 'Online', 'Offline', 'Completed'],
          report.courseWiseEnrollment.map((c: any) => [
            c.courseId,
            c.courseName,
            c.category,
            c.trainer,
            c.total,
            c.online,
            c.offline,
            c.completed,
          ])
        );
        break;
      case 'modes':
        exportToCsv(
          `learnsphere-online-vs-offline-${stamp}.csv`,
          ['Learning Mode', 'Student Count'],
          report.onlineVsOffline.map((m: any) => [m.mode, m.count])
        );
        break;
      case 'studentAttendance':
        exportToCsv(
          `learnsphere-student-attendance-${stamp}.csv`,
          ['Date', 'Student ID', 'Student Name', 'Course', 'Mode', 'Method', 'Status'],
          report.studentAttendance.map((a: any) => [
            a.date,
            a.student?.studentId || '',
            a.student?.fullName || '',
            a.course?.courseName || '',
            a.learningMode,
            a.markingMethod,
            a.status,
          ])
        );
        break;
      case 'staffAttendance':
        exportToCsv(
          `learnsphere-staff-attendance-${stamp}.csv`,
          ['Date', 'Staff ID', 'Name', 'Subject', 'Status', 'Remarks'],
          report.staffAttendance.map((a: any) => [
            a.date,
            a.staff?.staffId || '',
            a.staff?.fullName || '',
            a.staff?.handlingSubject || '',
            a.status,
            a.remarks || '',
          ])
        );
        break;
      case 'payments':
        exportToCsv(
          `learnsphere-payments-${stamp}.csv`,
          ['Payment ID', 'Student ID', 'Student Name', 'Course', 'Amount Paid', 'Balance', 'Method', 'Status', 'Date'],
          report.paymentCollections.map((p: any) => [
            p.paymentId,
            p.student?.studentId || '',
            p.student?.fullName || '',
            p.course?.courseName || '',
            p.amountPaid,
            p.balanceAmount,
            p.paymentMethod,
            p.paymentStatus,
            formatDate(p.paymentDate),
          ])
        );
        break;
      case 'pendingFees':
        exportToCsv(
          `learnsphere-pending-fees-${stamp}.csv`,
          ['Student ID', 'Student Name', 'Course', 'Total Fee', 'Paid', 'Balance', 'Status'],
          report.pendingFees.map((p: any) => [
            p.studentId,
            p.studentName,
            p.courseName,
            p.totalCourseFee,
            p.amountPaid,
            p.balanceAmount,
            p.status,
          ])
        );
        break;
      case 'completion':
        exportToCsv(
          `learnsphere-course-completion-${stamp}.csv`,
          ['Student ID', 'Student Name', 'Course', 'Trainer', 'Progress %', 'Status', 'Completion Date'],
          report.courseCompletions.map((e: any) => [
            e.student?.studentId || '',
            e.student?.fullName || '',
            e.course?.courseName || '',
            e.trainer?.fullName || '',
            e.progressPercentage,
            e.completionStatus,
            e.completionDate ? formatDate(e.completionDate) : '',
          ])
        );
        break;
    }
  };

  const renderTable = () => {
    if (!report) return null;

    switch (activeTab) {
      case 'registrations': {
        const cols: Column<any>[] = [
          { key: 'id', header: 'Student ID', render: (r) => <span className="font-mono">{r.studentId}</span> },
          { key: 'name', header: 'Name', render: (r) => <span className="font-medium">{r.fullName}</span> },
          { key: 'course', header: 'Course', render: (r) => r.course?.courseName || '' },
          { key: 'mode', header: 'Mode', render: (r) => <StatusText status={r.learningMode} /> },
          { key: 'date', header: 'Registered', render: (r) => <span className="font-mono">{formatDate(r.registrationDate)}</span> },
        ];
        return <DataTable data={report.registrations} columns={cols} rowKey={(r) => r._id} loading={loading} emptyState={<EmptyState icon={BarChart3} title="No registration data" description="No student registrations match the active filters." />} />;
      }
      case 'courses': {
        const cols: Column<any>[] = [
          { key: 'id', header: 'Course ID', render: (c) => <span className="font-mono">{c.courseId}</span> },
          { key: 'name', header: 'Course', render: (c) => <span className="font-medium">{c.courseName}</span> },
          { key: 'trainer', header: 'Trainer', render: (c) => c.trainer },
          { key: 'total', header: 'Enrolled', align: 'right', render: (c) => <span className="tabular-nums font-semibold">{c.total}</span> },
          { key: 'online', header: 'Online', align: 'right', render: (c) => <span className="tabular-nums">{c.online}</span> },
          { key: 'offline', header: 'Offline', align: 'right', render: (c) => <span className="tabular-nums">{c.offline}</span> },
          { key: 'completed', header: 'Completed', align: 'right', render: (c) => <span className="tabular-nums">{c.completed}</span> },
        ];
        return <DataTable data={report.courseWiseEnrollment} columns={cols} rowKey={(c) => c.courseId} loading={loading} />;
      }
      case 'modes': {
        const cols: Column<any>[] = [
          { key: 'mode', header: 'Learning Mode', render: (m) => <StatusText status={m.mode} /> },
          { key: 'count', header: 'Total Students', align: 'right', render: (m) => <span className="tabular-nums font-semibold">{m.count}</span> },
        ];
        return <DataTable data={report.onlineVsOffline} columns={cols} rowKey={(m) => m.mode} loading={loading} />;
      }
      case 'studentAttendance': {
        const cols: Column<any>[] = [
          { key: 'date', header: 'Date', render: (a) => <span className="font-mono">{a.date}</span> },
          { key: 'student', header: 'Student', render: (a) => `${a.student?.fullName} (${a.student?.studentId})` },
          { key: 'course', header: 'Course', render: (a) => a.course?.courseName || '' },
          { key: 'method', header: 'Method', render: (a) => <StatusText status={a.markingMethod} /> },
          { key: 'status', header: 'Status', render: (a) => <StatusText status={a.status} /> },
        ];
        return <DataTable data={report.studentAttendance} columns={cols} rowKey={(a) => a._id} loading={loading} emptyState={<EmptyState icon={BarChart3} title="No student attendance logs" description="No attendance records match the selected date range or course." />} />;
      }
      case 'staffAttendance': {
        const cols: Column<any>[] = [
          { key: 'date', header: 'Date', render: (a) => <span className="font-mono">{a.date}</span> },
          { key: 'staff', header: 'Staff', render: (a) => `${a.staff?.fullName} (${a.staff?.staffId})` },
          { key: 'subject', header: 'Subject', render: (a) => a.staff?.handlingSubject || '' },
          { key: 'status', header: 'Status', render: (a) => <StatusText status={a.status} /> },
        ];
        return <DataTable data={report.staffAttendance} columns={cols} rowKey={(a) => a._id} loading={loading} emptyState={<EmptyState icon={BarChart3} title="No staff attendance logs" description="No staff attendance records match the selected date range." />} />;
      }
      case 'payments': {
        const cols: Column<any>[] = [
          { key: 'id', header: 'Payment ID', render: (p) => <span className="font-mono">{p.paymentId}</span> },
          { key: 'student', header: 'Student', render: (p) => p.student?.fullName || '' },
          { key: 'course', header: 'Course', render: (p) => p.course?.courseName || '' },
          { key: 'paid', header: 'Paid', align: 'right', render: (p) => <span className="tabular-nums font-semibold">{formatINR(p.amountPaid)}</span> },
          { key: 'method', header: 'Method', render: (p) => p.paymentMethod },
          { key: 'date', header: 'Date', render: (p) => <span className="font-mono">{formatDate(p.paymentDate)}</span> },
        ];
        return <DataTable data={report.paymentCollections} columns={cols} rowKey={(p) => p._id} loading={loading} emptyState={<EmptyState icon={BarChart3} title="No payment collections" description="No payment transactions match the active filters." />} />;
      }
      case 'pendingFees': {
        const cols: Column<any>[] = [
          { key: 'id', header: 'Student ID', render: (p) => <span className="font-mono">{p.studentId}</span> },
          { key: 'name', header: 'Student', render: (p) => p.studentName },
          { key: 'course', header: 'Course', render: (p) => p.courseName },
          { key: 'total', header: 'Total Fee', align: 'right', render: (p) => formatINR(p.totalCourseFee) },
          { key: 'paid', header: 'Paid', align: 'right', render: (p) => formatINR(p.amountPaid) },
          { key: 'balance', header: 'Balance', align: 'right', render: (p) => <span className="font-semibold text-amber-600 tabular-nums">{formatINR(p.balanceAmount)}</span> },
          { key: 'status', header: 'Status', render: (p) => <StatusText status={p.status} /> },
        ];
        return <DataTable data={report.pendingFees} columns={cols} rowKey={(p) => `${p.studentId}-${p.courseName}`} loading={loading} emptyState={<EmptyState icon={BarChart3} title="No pending fees" description="All enrolled students have settled their balances or no enrollments exist." />} />;
      }
      case 'completion': {
        const cols: Column<any>[] = [
          { key: 'student', header: 'Student', render: (e) => `${e.student?.fullName} (${e.student?.studentId})` },
          { key: 'course', header: 'Course', render: (e) => e.course?.courseName || '' },
          { key: 'trainer', header: 'Trainer', render: (e) => e.trainer?.fullName || 'Unassigned' },
          { key: 'pct', header: 'Progress', align: 'right', render: (e) => <span className="tabular-nums">{e.progressPercentage}%</span> },
          { key: 'status', header: 'Status', render: (e) => <StatusText status={e.completionStatus} /> },
        ];
        return <DataTable data={report.courseCompletions} columns={cols} rowKey={(e) => e._id} loading={loading} emptyState={<EmptyState icon={BarChart3} title="No completion data" description="No enrollments match the active filters." />} />;
      }
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Reports & Analytics
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Filterable database analytics across registrations, attendance, fees, and course completions with CSV export
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownloadCsv}
          disabled={!report}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Download CSV</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-xs">
        <div className="flex items-center gap-1.5 text-slate-500 self-center mr-1">
          <Filter className="h-3.5 w-3.5" />
          <span className="font-medium">Filters:</span>
        </div>
        <div>
          <label className="block font-medium text-slate-500 mb-1">From Date</label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5"
          />
        </div>
        <div>
          <label className="block font-medium text-slate-500 mb-1">To Date</label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5"
          />
        </div>
        <div>
          <label className="block font-medium text-slate-500 mb-1">Course</label>
          <select
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5"
          >
            <option value="">All Courses</option>
            {courses.map((c) => (
              <option key={c._id} value={c._id}>
                {c.courseName}
              </option>
            ))}
          </select>
        </div>
        {(startDate || endDate || courseId) && (
          <button
            type="button"
            onClick={() => {
              setStartDate('');
              setEndDate('');
              setCourseId('');
            }}
            className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            Reset
          </button>
        )}
      </div>

      {report && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard label="Filtered Registrations" value={report.summary.registrations} />
          <KpiCard label="Collections" value={formatINR(report.summary.totalCollected)} tone="success" />
          <KpiCard label="Pending Fees" value={formatINR(report.summary.totalPending)} tone="warning" />
          <KpiCard label="Attendance Logs" value={report.summary.studentAttendanceRecords} />
        </div>
      )}

      {report && report.courseWiseEnrollment.length > 0 && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs font-semibold mb-3">Course-wise Enrollment & Completion</div>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={report.courseWiseEnrollment}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                <XAxis dataKey="courseName" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="online" name="Online" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                <Bar dataKey="offline" name="Offline" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
                <Bar dataKey="completed" name="Completed" fill="#16a34a" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Report Selector Tabs */}
      <div className="flex flex-wrap gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 p-1">
        {reportTabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              activeTab === t.id
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 px-4 py-2.5 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {renderTable()}
    </div>
  );
}
