import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Layers,
  MessageSquare,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../components/ui/EmptyState';
import { staffApiRequest } from '../context/StaffAuthContext';
import type {
  StaffCourseWorkspaceData,
  StaffDashboardSummary,
  StaffDoubtRecord,
  StaffRecentActivity,
} from '../types/staffPortal';
import { formatDateTime } from '../utils/formatters';

export function StaffDashboardPage() {
  const [courses, setCourses] = useState<StaffCourseWorkspaceData[]>([]);
  const [recentActivities, setRecentActivities] = useState<StaffRecentActivity[]>([]);
  const [recentDoubts, setRecentDoubts] = useState<StaffDoubtRecord[]>([]);
  const [summary, setSummary] = useState<StaffDashboardSummary>({
    assignedCoursesCount: 0,
    enrolledStudentsCount: 0,
    uniqueStudentsCount: 0,
    totalModulesCount: 0,
    totalTopicsCount: 0,
    pendingDoubtsCount: 0,
    inProgressDoubtsCount: 0,
    answeredDoubtsCount: 0,
    resolvedDoubtsCount: 0,
    openDoubtsCount: 0,
    certificatesIssuedCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await staffApiRequest<{
        success: boolean;
        data: {
          courses: StaffCourseWorkspaceData[];
          recentActivities: StaffRecentActivity[];
          recentDoubts: StaffDoubtRecord[];
          summary: StaffDashboardSummary;
        };
      }>('/api/staff-portal/dashboard');
      setCourses(res.data.courses || []);
      setRecentActivities(res.data.recentActivities || []);
      setRecentDoubts(res.data.recentDoubts || []);
      setSummary(res.data.summary);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load staff overview.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="h-24 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse"
            />
          ))}
        </div>
        <div className="h-64 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {/* KPI Overview Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Assigned Courses</span>
            <BookOpen className="h-4 w-4 text-teal-600" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums">{summary.assignedCoursesCount}</div>
          <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
            {summary.certificatesIssuedCount} certificates earned
          </div>
        </div>

        <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Enrolled Students</span>
            <Users className="h-4 w-4 text-indigo-600" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums">{summary.enrolledStudentsCount}</div>
          <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
            {summary.uniqueStudentsCount} unique learners
          </div>
        </div>

        <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Modules & Topics</span>
            <Layers className="h-4 w-4 text-sky-600" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums">{summary.totalModulesCount}</div>
          <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
            {summary.totalTopicsCount} learning topics
          </div>
        </div>

        <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Pending Doubts</span>
            <Clock className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums">{summary.openDoubtsCount}</div>
          <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
            {summary.pendingDoubtsCount} pending · {summary.inProgressDoubtsCount} in progress
          </div>
        </div>

        <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Resolved Doubts</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums">{summary.resolvedDoubtsCount}</div>
          <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
            {summary.answeredDoubtsCount} answered awaiting confirm
          </div>
        </div>
      </div>

      {/* Main Content Split: My Assigned Courses & Recent Doubts / Student Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Assigned Courses List */}
        <section className="lg:col-span-7 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800 pb-3">
            <div>
              <h2 className="font-display text-sm font-semibold">My Assigned Courses</h2>
              <p className="text-[11px] text-slate-500">
                Open any course workspace to inspect modules, students, progress, and doubts
              </p>
            </div>
            <Link
              to="/staff/courses"
              className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap shrink-0"
            >
              <span>View all</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {courses.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title="No assigned courses yet"
              description="Courses assigned to you by an administrator will appear here automatically."
            />
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {courses.map((c) => {
                const pendingDoubts = c.doubts.filter((d) =>
                  ['Pending', 'In Progress'].includes(d.status)
                ).length;
                return (
                  <div
                    key={c._id}
                    className="py-3.5 first:pt-1 last:pb-1 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 text-[11px] text-slate-500">
                        <span className="font-mono font-semibold text-teal-700 dark:text-teal-400">
                          {c.courseId}
                        </span>
                        <span>·</span>
                        <span>{c.category}</span>
                        <span>·</span>
                        <span>{c.status}</span>
                      </div>
                      <Link
                        to={`/staff/courses/${c._id}`}
                        className="block font-semibold text-sm text-slate-900 dark:text-slate-100 hover:text-teal-700 dark:hover:text-teal-400 truncate"
                      >
                        {c.courseName}
                      </Link>
                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 tabular-nums">
                        <span>{c.moduleCount} modules</span>
                        <span>·</span>
                        <span>{c.totalTopics} topics</span>
                        <span>·</span>
                        <span>{c.students.length} students</span>
                        <span>·</span>
                        <span className={pendingDoubts > 0 ? 'text-amber-600 font-medium' : ''}>
                          {pendingDoubts} open doubts
                        </span>
                      </div>
                    </div>

                    <Link
                      to={`/staff/courses/${c._id}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-teal-50 dark:hover:bg-teal-950/30 hover:border-teal-300 dark:hover:border-teal-800 whitespace-nowrap shrink-0"
                    >
                      <span>Open Workspace</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Recently Submitted Doubts + Recent Activities */}
        <div className="lg:col-span-5 space-y-5">
          <section className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-amber-600" />
                <h2 className="font-display text-sm font-semibold">Recent Student Doubts</h2>
              </div>
              <Link
                to="/staff/doubts"
                className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap"
              >
                Manage Doubts →
              </Link>
            </div>

            {recentDoubts.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500">
                No doubts submitted across your courses yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                {recentDoubts.slice(0, 5).map((d) => (
                  <div key={d._id} className="py-2.5 first:pt-0 last:pb-0 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-mono text-teal-700 dark:text-teal-400">
                        {d.doubtId} · {d.course?.courseId}
                      </span>
                      <span className="font-semibold text-slate-600 dark:text-slate-300">
                        {d.status}
                      </span>
                    </div>
                    <div className="font-medium text-slate-900 dark:text-slate-100 line-clamp-1">
                      {d.subject || d.question}
                    </div>
                    <div className="text-[11px] text-slate-500 tabular-nums">
                      {d.student?.fullName || 'Student'} · {formatDateTime(d.createdAt)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Award className="h-4 w-4 text-teal-600" />
                <h2 className="font-display text-sm font-semibold">Recent Student Activity</h2>
              </div>
            </div>

            {recentActivities.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500">
                Student enrollments, quizzes, certificates, and doubts will appear here.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                {recentActivities.slice(0, 6).map((act) => (
                  <div key={act.id} className="py-2.5 first:pt-0 last:pb-0 space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {act.title}
                      </span>
                      <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
                        {formatDateTime(act.timestamp)}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {act.description}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
