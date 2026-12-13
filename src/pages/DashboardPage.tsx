import {
  AlertCircle,
  AlertTriangle,
  BookOpen,
  Calendar,
  CreditCard,
  IndianRupee,
  RefreshCw,
  UserCheck,
  UserMinus,
  Users,
  Wifi,
  Building2,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { KpiCard } from '../components/ui/KpiCard';
import { StatusText } from '../components/ui/StatusBadge';
import { apiRequest } from '../services/api';
import type { DashboardData } from '../types';
import { formatDate, formatINR } from '../utils/formatters';

const MODE_COLORS = ['#4f46e5', '#0ea5e9'];

export function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ success: boolean; data: DashboardData }>(
        '/api/dashboard'
      );
      setData(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="h-24 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="h-72 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />
          <div className="h-72 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 p-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 text-sm text-red-700 dark:text-red-300">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
        <button
          type="button"
          onClick={loadDashboard}
          className="rounded-lg border border-red-200 dark:border-red-800 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-red-700 dark:text-red-300 hover:bg-red-50 cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!data) return null;

  const { metrics, charts, recentRegistrations, recentPayments, todayAttendance, upcomingCourses } =
    data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Executive Overview
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Live operational metrics synchronized from MongoDB Atlas
          </p>
        </div>
        <button
          type="button"
          onClick={loadDashboard}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Data</span>
        </button>
      </div>

      {metrics.coursesNeedingReassignment > 0 && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-900/70 bg-amber-50 dark:bg-amber-950/30 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5 text-amber-800 dark:text-amber-300">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              <strong>{metrics.coursesNeedingReassignment}</strong> active course(s) require trainer
              reassignment because their assigned trainer has resigned.
            </span>
          </div>
          <Link
            to="/assignments"
            className="rounded-lg border border-amber-300 dark:border-amber-800 bg-white dark:bg-slate-900 px-3 py-1.5 font-medium text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-slate-800"
          >
            Reassign Trainers
          </Link>
        </div>
      )}

      {(metrics.pendingStaffRequests ?? 0) > 0 && (
        <div className="rounded-xl border border-indigo-200 dark:border-indigo-900/70 bg-indigo-50/70 dark:bg-indigo-950/30 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5 text-indigo-800 dark:text-indigo-200">
            <UserCheck className="h-4 w-4 shrink-0" />
            <span>
              <strong>{metrics.pendingStaffRequests}</strong> staff account activation{' '}
              {metrics.pendingStaffRequests === 1 ? 'request is' : 'requests are'} waiting for administrator approval.
            </span>
          </div>
          <Link
            to="/staff-requests"
            className="rounded-lg border border-indigo-300 dark:border-indigo-800 bg-white dark:bg-slate-900 px-3 py-1.5 font-medium text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-slate-800"
          >
            Review Staff Requests →
          </Link>
        </div>
      )}

      {/* 8 Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Total Students"
          value={metrics.totalStudents}
          sublabel={`${metrics.activeStudents} active enrolled`}
          icon={Users}
          tone="accent"
        />
        <KpiCard
          label="Online Students"
          value={metrics.onlineStudents}
          sublabel="Auto-login enabled"
          icon={Wifi}
        />
        <KpiCard
          label="Offline Students"
          value={metrics.offlineStudents}
          sublabel="Classroom attendance"
          icon={Building2}
        />
        <KpiCard
          label="Total Courses"
          value={metrics.totalCourses}
          sublabel="Technical & Non-Technical"
          icon={BookOpen}
        />
        <KpiCard
          label="Active Staff"
          value={metrics.activeStaff}
          sublabel={`${metrics.totalStaff} total staff records`}
          icon={UserCheck}
          tone="success"
        />
        <KpiCard
          label="Resigned Staff"
          value={metrics.resignedStaff}
          sublabel="Archived with full history"
          icon={UserMinus}
        />
        <KpiCard
          label="Total Revenue"
          value={formatINR(metrics.totalRevenue)}
          sublabel="Cumulative fee collections"
          icon={IndianRupee}
          tone="success"
        />
        <KpiCard
          label="Pending Payments"
          value={formatINR(metrics.pendingPayments)}
          sublabel="Outstanding balance"
          icon={CreditCard}
          tone={metrics.pendingPayments > 0 ? 'warning' : 'default'}
        />
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xs">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Student Registration Overview
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Monthly Online vs Offline student enrollments
            </p>
          </div>
          {charts.registrationOverview.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
              No student registrations recorded yet.
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts.registrationOverview}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '0.625rem',
                      fontSize: '12px',
                      borderColor: 'rgba(148,163,184,0.25)',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="online" name="Online" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="offline" name="Offline" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xs">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Online vs Offline Distribution
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Breakdown by learning mode
            </p>
          </div>
          {metrics.totalStudents === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
              Awaiting initial student registrations.
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={charts.modeDistribution}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={76}
                    paddingAngle={4}
                  >
                    {charts.modeDistribution.map((entry, idx) => (
                      <Cell key={entry.name} fill={MODE_COLORS[idx % MODE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      borderRadius: '0.625rem',
                      fontSize: '12px',
                      borderColor: 'rgba(148,163,184,0.25)',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xs">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Course-wise Student Distribution
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Active enrollment counts across all courses
            </p>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.courseDistribution} layout="vertical" margin={{ left: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="name" width={135} tick={{ fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '0.625rem',
                    fontSize: '12px',
                    borderColor: 'rgba(148,163,184,0.25)',
                  }}
                />
                <Bar dataKey="students" name="Enrolled Students" fill="#4f46e5" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xs">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Payment & Completion Overview
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Fee settlement status and student course progress counts
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.paymentStatusOverview}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                <XAxis dataKey="status" tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '0.625rem',
                    fontSize: '12px',
                    borderColor: 'rgba(148,163,184,0.25)',
                  }}
                />
                <Bar dataKey="count" name="Enrollments" fill="#16a34a" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.completionOverview}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                <XAxis dataKey="status" tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '0.625rem',
                    fontSize: '12px',
                    borderColor: 'rgba(148,163,184,0.25)',
                  }}
                />
                <Bar dataKey="count" name="Progress" fill="#0284c7" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Attendance Overview + Today's Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xs">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Attendance Overview
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Recent daily Present vs Absent student attendance trend
            </p>
          </div>
          {charts.attendanceOverview.length === 0 ? (
            <div className="h-48 flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
              No student attendance records logged yet.
            </div>
          ) : (
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={charts.attendanceOverview}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '0.625rem',
                      fontSize: '12px',
                      borderColor: 'rgba(148,163,184,0.25)',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Line type="monotone" dataKey="present" name="Present" stroke="#16a34a" strokeWidth={2} />
                  <Line type="monotone" dataKey="absent" name="Absent" stroke="#dc2626" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Today&apos;s Attendance Summary
              </h3>
              <Calendar className="h-4 w-4 text-slate-400" />
            </div>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 font-mono">
              {todayAttendance.date}
            </p>
          </div>

          <div className="mt-4 divide-y divide-slate-200/80 dark:divide-slate-800 text-xs">
            <div className="py-3 flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-400">Students Present</span>
              <span className="font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                {todayAttendance.studentPresent}
              </span>
            </div>
            <div className="py-3 flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-400">Students Absent</span>
              <span className="font-semibold text-red-600 dark:text-red-400 tabular-nums">
                {todayAttendance.studentAbsent}
              </span>
            </div>
            <div className="py-3 flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-400">Staff Present</span>
              <span className="font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                {todayAttendance.staffPresent}
              </span>
            </div>
            <div className="py-3 flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-400">Staff Absent</span>
              <span className="font-semibold text-red-600 dark:text-red-400 tabular-nums">
                {todayAttendance.staffAbsent}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Tables Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Recent Student Registrations */}
        <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xs">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Recent Student Registrations
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
            Latest enrollments received
          </p>
          {recentRegistrations.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
              No student registrations yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-200/80 dark:divide-slate-800 text-xs">
              {recentRegistrations.map((r) => (
                <div
                  key={r._id}
                  className="-mx-2 px-2 py-2.5 rounded-lg flex items-center justify-between gap-2 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-slate-900 dark:text-slate-100 truncate">
                      {r.fullName}
                    </div>
                    <div className="text-slate-500 dark:text-slate-400 truncate">
                      {r.studentId} · {r.courseName}
                    </div>
                  </div>
                  <StatusText status={r.learningMode} />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Payment Activities */}
        <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xs">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Recent Payment Activities
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
            Latest fee transactions
          </p>
          {recentPayments.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
              No payment transactions recorded yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-200/80 dark:divide-slate-800 text-xs">
              {recentPayments.map((p) => (
                <div
                  key={p._id}
                  className="-mx-2 px-2 py-2.5 rounded-lg flex items-center justify-between gap-2 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-slate-900 dark:text-slate-100 truncate">
                      {p.studentName}
                    </div>
                    <div className="text-slate-500 dark:text-slate-400 truncate">
                      {p.paymentId} · {p.courseName}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                      {formatINR(p.amountPaid)}
                    </div>
                    <StatusText status={p.paymentStatus} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Upcoming Course Start Dates */}
        <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xs">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Upcoming Course Start Dates
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
            Scheduled batches and assigned trainers
          </p>
          {upcomingCourses.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
              No upcoming batches scheduled.
            </p>
          ) : (
            <div className="divide-y divide-slate-200/80 dark:divide-slate-800 text-xs">
              {upcomingCourses.map((c) => (
                <div
                  key={c._id}
                  className="-mx-2 px-2 py-2.5 rounded-lg flex items-center justify-between gap-2 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-slate-900 dark:text-slate-100 truncate">
                      {c.courseName}
                    </div>
                    <div className="text-slate-500 dark:text-slate-400 truncate">
                      {c.category} · Trainer: {c.trainerName}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono text-[11px] text-slate-700 dark:text-slate-300">
                      {formatDate(c.startDate)}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      {formatINR(c.price)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
