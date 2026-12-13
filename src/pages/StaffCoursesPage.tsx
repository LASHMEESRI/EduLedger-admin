import { ArrowRight, BookOpen, Clock, Layers, MessageSquare, Search, Users } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../components/ui/EmptyState';
import { staffApiRequest } from '../context/StaffAuthContext';
import { formatDate } from '../utils/formatters';

interface StaffAssignedCourseSummary {
  _id: string;
  courseId: string;
  courseName: string;
  category: string;
  track: string;
  level: string;
  description: string;
  duration: string;
  thumbnail: string;
  assignedAt: string | null;
  status: string;
  moduleCount: number;
  topicCount: number;
  enrolledCount: number;
  completedStudentsCount: number;
  pendingDoubtsCount: number;
  totalDoubtsCount: number;
  hasPendingContentApproval?: boolean;
}

export function StaffCoursesPage() {
  const [courses, setCourses] = useState<StaffAssignedCourseSummary[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadCourses = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter !== 'All') params.set('status', statusFilter);

      const res = await staffApiRequest<{
        success: boolean;
        data: StaffAssignedCourseSummary[];
      }>(`/api/staff-portal/courses?${params}`);
      setCourses(res.data || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load assigned courses.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadCourses();
    }, 180);
    return () => clearTimeout(timer);
  }, [loadCourses]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            My Assigned Courses
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Courses specifically assigned to you by the administrator
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 text-xs">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by course ID, title, or track..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-9 pr-3 py-1.5 focus:outline-none focus:border-teal-500"
          />
        </div>

        <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5">
          {(['All', 'Upcoming', 'Ongoing', 'Completed'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-md px-3 py-1.5 font-medium whitespace-nowrap cursor-pointer ${
                statusFilter === st
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="h-64 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse"
            />
          ))}
        </div>
      ) : courses.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No assigned courses found"
          description="No active courses matching your filter are currently assigned to your staff profile."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {courses.map((course) => (
            <div
              key={course._id}
              className="flex flex-col rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
            >
              <div className="relative h-36 w-full bg-gradient-to-br from-teal-700 via-teal-600 to-slate-800 flex items-end p-4">
                {course.thumbnail ? (
                  <img
                    src={course.thumbnail}
                    alt={course.courseName}
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 h-full w-full object-cover"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                ) : null}
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/30 to-transparent" />
                <div className="relative z-10 text-white space-y-0.5">
                  <div className="text-[11px] font-mono text-teal-200">
                    {course.courseId} · {course.category} · {course.status}
                  </div>
                  <h3 className="font-display text-sm font-semibold leading-snug line-clamp-2">
                    {course.courseName}
                  </h3>
                </div>
              </div>

              <div className="flex-1 p-4 space-y-3 text-xs">
                <p className="text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                  {course.description || 'Course curriculum and learning resources managed in LearnSphere.'}
                </p>

                <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                  <div>
                    Duration: <span className="font-medium text-slate-800 dark:text-slate-200">{course.duration || 'Self-paced'}</span>
                  </div>
                  <div>
                    Assigned: <span className="font-medium text-slate-800 dark:text-slate-200">{formatDate(course.assignedAt)}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] tabular-nums">
                  <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300">
                    <Layers className="h-3.5 w-3.5 text-teal-600" />
                    {course.moduleCount}M / {course.topicCount}T
                  </span>
                  <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300">
                    <Users className="h-3.5 w-3.5 text-indigo-600" />
                    {course.enrolledCount} Students
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 font-medium ${
                      course.pendingDoubtsCount > 0
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-slate-500'
                    }`}
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    {course.pendingDoubtsCount} Pending
                  </span>
                </div>

                {course.hasPendingContentApproval && (
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-amber-700 dark:text-amber-300 pt-1">
                    <Clock className="h-3.5 w-3.5 shrink-0" />
                    <span>Content revision awaiting Admin approval</span>
                  </div>
                )}
              </div>

              <div className="px-4 pb-4">
                <Link
                  to={`/staff/courses/${course._id}`}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-teal-600 px-3 py-2 text-xs font-medium text-white hover:bg-teal-700 transition-colors whitespace-nowrap"
                >
                  <span>Open Course Workspace</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
