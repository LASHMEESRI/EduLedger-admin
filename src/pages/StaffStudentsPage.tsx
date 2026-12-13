import { Search, Users } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { StaffStudentDetailModal } from '../components/staff/StaffStudentDetailModal';
import { EmptyState } from '../components/ui/EmptyState';
import { Pagination } from '../components/ui/Pagination';
import { staffApiRequest } from '../context/StaffAuthContext';
import type { PaginationMeta } from '../types';
import type { StaffCourseStudentRow } from '../types/staffPortal';
import { formatDate } from '../utils/formatters';

interface AssignedCourseOption {
  _id: string;
  courseId: string;
  courseName: string;
}

export function StaffStudentsPage() {
  const [students, setStudents] = useState<StaffCourseStudentRow[]>([]);
  const [courses, setCourses] = useState<AssignedCourseOption[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta | null>(null);
  const [search, setSearch] = useState('');
  const [courseFilter, setCourseFilter] = useState('');
  const [completionFilter, setCompletionFilter] = useState('');
  const [page, setPage] = useState(1);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    staffApiRequest<{ success: boolean; data: AssignedCourseOption[] }>(
      '/api/staff-portal/courses'
    )
      .then((res) => setCourses(res.data || []))
      .catch(() => {});
  }, []);

  const loadStudents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ page: String(page), limit: '20' });
      if (search.trim()) params.set('search', search.trim());
      if (courseFilter) params.set('courseId', courseFilter);
      if (completionFilter) params.set('completionStatus', completionFilter);

      const res = await staffApiRequest<{
        success: boolean;
        data: StaffCourseStudentRow[];
        pagination: PaginationMeta;
      }>(`/api/staff-portal/students?${params}`);

      setStudents(res.data || []);
      setPagination(res.pagination || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load enrolled students.');
    } finally {
      setLoading(false);
    }
  }, [page, search, courseFilter, completionFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadStudents();
    }, 180);
    return () => clearTimeout(timer);
  }, [loadStudents]);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
          Enrolled Students
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Monitor course progress, quiz performance, and certifications across your assigned courses
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 text-xs">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search student name, ID, email, or course..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-9 pr-3 py-1.5 focus:outline-none focus:border-teal-500"
          />
        </div>

        <select
          value={courseFilter}
          onChange={(e) => {
            setPage(1);
            setCourseFilter(e.target.value);
          }}
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5"
        >
          <option value="">All Assigned Courses</option>
          {courses.map((c) => (
            <option key={c._id} value={c._id}>
              {c.courseId} — {c.courseName}
            </option>
          ))}
        </select>

        <select
          value={completionFilter}
          onChange={(e) => {
            setPage(1);
            setCompletionFilter(e.target.value);
          }}
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5"
        >
          <option value="">All Progress States</option>
          <option value="Not Started">Not Started</option>
          <option value="In Progress">In Progress</option>
          <option value="Completed">Completed</option>
        </select>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-xs text-slate-500">
          Loading enrolled student records...
        </div>
      ) : students.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No enrolled students found"
          description="Students enrolled in your assigned courses will appear here."
        />
      ) : (
        <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto text-xs">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="py-3 px-4 font-medium">Student</th>
                <th className="py-3 px-4 font-medium">Course</th>
                <th className="py-3 px-4 font-medium">Enrolled Date</th>
                <th className="py-3 px-4 font-medium">Learning Progress</th>
                <th className="py-3 px-4 font-medium">Quiz</th>
                <th className="py-3 px-4 font-medium">Certificate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {students.map((st) => (
                <tr
                  key={st.enrollmentId}
                  onClick={() => setSelectedStudentId(st.studentObjectId)}
                  className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer transition-colors"
                >
                  <td className="py-3 px-4">
                    <div className="font-semibold text-slate-900 dark:text-slate-100">
                      {st.fullName}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      <span className="font-mono">{st.studentId}</span> · {st.email}
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-medium text-slate-800 dark:text-slate-200">
                      {st.course?.courseName}
                    </div>
                    <div className="text-[11px] font-mono text-teal-700 dark:text-teal-400">
                      {st.course?.courseId} · {st.learningMode}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300 tabular-nums">
                    {formatDate(st.enrolledAt)}
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-semibold tabular-nums">
                      {st.progressPercentage}% · {st.completionStatus}
                    </div>
                    <div className="text-[11px] text-slate-500 tabular-nums">
                      {st.completedTopicsCount}/{st.totalTopics} topics
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    {st.quizStatus.attempted ? (
                      <span
                        className={`font-semibold tabular-nums ${
                          st.quizStatus.passed
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {st.quizStatus.bestScore}/{st.quizStatus.total} (
                        {st.quizStatus.passed ? 'Passed' : `${st.quizStatus.attempts} tries`})
                      </span>
                    ) : (
                      <span className="text-slate-400">Not attempted</span>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    {st.certificate ? (
                      <span className="font-mono font-semibold text-teal-700 dark:text-teal-400">
                        {st.certificate.certificateId}
                      </span>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Pagination pagination={pagination} onPageChange={setPage} />

      <StaffStudentDetailModal
        studentId={selectedStudentId}
        onClose={() => setSelectedStudentId(null)}
      />
    </div>
  );
}
