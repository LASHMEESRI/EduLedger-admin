import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Layers,
  List,
  MessageSquare,
  Paperclip,
  RotateCcw,
  Send,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { EmptyState } from '../components/ui/EmptyState';
import { Pagination } from '../components/ui/Pagination';
import { Toast, type ToastMessage } from '../components/ui/Toast';
import { apiRequest } from '../services/api';
import type { CourseItem, PaginationMeta } from '../types';
import { formatDate, formatDateTime } from '../utils/formatters';

type UnifiedDoubtStatus = 'Pending' | 'In Progress' | 'Answered' | 'Resolved';

interface OverallDoubtCounts {
  All: number;
  Pending: number;
  'In Progress': number;
  Answered: number;
  Resolved: number;
}

interface CourseDoubtSummary {
  _id: string;
  courseId: string;
  courseName: string;
  category: string;
  instructorName: string;
  total: number;
  Pending: number;
  'In Progress': number;
  Answered: number;
  Resolved: number;
  latestDoubtAt: string | null;
}

interface AdminDoubtRecord {
  _id: string;
  doubtId?: string;
  moduleId?: string;
  moduleTitle?: string;
  topicId?: string;
  topicTitle?: string;
  subject?: string;
  question: string;
  attachmentUrl?: string;
  attachmentName?: string;
  status: UnifiedDoubtStatus;
  createdAt: string;
  student: {
    _id: string;
    studentId: string;
    fullName: string;
    email: string;
  } | null;
  course: {
    _id: string;
    courseId: string;
    courseName: string;
    instructorName?: string;
  } | null;
  replies: Array<{
    _id: string;
    authorType: 'staff' | 'admin' | 'student';
    authorName: string;
    message: string;
    createdAt: string;
  }>;
}

function getSafeHref(url?: string): string | null {
  const trimmed = (url || '').trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function getStatusColorClass(status: UnifiedDoubtStatus): string {
  switch (status) {
    case 'Resolved':
      return 'text-emerald-600 dark:text-emerald-400';
    case 'Answered':
      return 'text-indigo-600 dark:text-indigo-400';
    case 'In Progress':
      return 'text-sky-600 dark:text-sky-400';
    case 'Pending':
    default:
      return 'text-amber-600 dark:text-amber-400';
  }
}

export function DoubtsPage() {
  const [doubts, setDoubts] = useState<AdminDoubtRecord[]>([]);
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [overallCounts, setOverallCounts] = useState<OverallDoubtCounts>({
    All: 0,
    Pending: 0,
    'In Progress': 0,
    Answered: 0,
    Resolved: 0,
  });
  const [courseSummaries, setCourseSummaries] = useState<CourseDoubtSummary[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta | null>(null);
  const [statusFilter, setStatusFilter] = useState<'All' | UnifiedDoubtStatus>('All');
  const [courseFilter, setCourseFilter] = useState('');
  const [viewMode, setViewMode] = useState<'course-wise' | 'list'>('course-wise');
  const [showZeroCourses, setShowZeroCourses] = useState(false);
  const [collapsedCourses, setCollapsedCourses] = useState<Record<string, boolean>>({});
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const limit = viewMode === 'course-wise' ? '100' : '25';
      const params = new URLSearchParams({ page: String(page), limit });
      if (statusFilter !== 'All') params.set('status', statusFilter);
      if (courseFilter) params.set('courseId', courseFilter);

      const [doubtsRes, coursesRes] = await Promise.all([
        apiRequest<{
          success: boolean;
          data: AdminDoubtRecord[];
          overallCounts?: OverallDoubtCounts;
          courseSummaries?: CourseDoubtSummary[];
          pagination: PaginationMeta;
        }>(`/api/doubts?${params}`),
        apiRequest<{ success: boolean; data: CourseItem[] }>('/api/courses?deleted=0'),
      ]);
      setDoubts(doubtsRes.data);
      if (doubtsRes.overallCounts) {
        setOverallCounts(doubtsRes.overallCounts);
      }
      if (Array.isArray(doubtsRes.courseSummaries)) {
        setCourseSummaries(doubtsRes.courseSummaries);
      }
      setPagination(doubtsRes.pagination);
      setCourses(coursesRes.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load doubts.');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, courseFilter, viewMode]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleReply = async (id: string) => {
    const message = (replyDrafts[id] || '').trim();
    if (!message) return;
    setBusyId(id);
    try {
      await apiRequest(`/api/doubts/${id}/reply`, {
        method: 'POST',
        body: JSON.stringify({ message }),
      });
      setReplyDrafts((prev) => ({ ...prev, [id]: '' }));
      setToast({ type: 'success', text: 'Reply posted.' });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to post reply.');
    } finally {
      setBusyId(null);
    }
  };

  const handleMarkStatus = async (id: string, status: UnifiedDoubtStatus) => {
    setBusyId(id);
    try {
      await apiRequest(`/api/doubts/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setToast({ type: 'success', text: `Doubt marked as ${status}.` });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update status.');
    } finally {
      setBusyId(null);
    }
  };

  const toggleCourseCollapse = (key: string) => {
    setCollapsedCourses((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const visibleCourseSummaries = useMemo(() => {
    const withDoubts = courseSummaries.filter((cs) => cs.total > 0);
    if (showZeroCourses || withDoubts.length === 0) return courseSummaries;
    return withDoubts;
  }, [courseSummaries, showZeroCourses]);

  const zeroDoubtCoursesCount = useMemo(
    () => courseSummaries.filter((cs) => cs.total === 0).length,
    [courseSummaries]
  );

  const groupedByCourse = useMemo(() => {
    const summaryLookup = new Map(courseSummaries.map((cs) => [cs._id, cs]));
    const groups = new Map<
      string,
      {
        key: string;
        courseId: string;
        courseName: string;
        instructorName: string;
        summary: CourseDoubtSummary | null;
        items: AdminDoubtRecord[];
      }
    >();

    for (const d of doubts) {
      const key = d.course?._id || 'unassigned';
      if (!groups.has(key)) {
        const sum = summaryLookup.get(key) || null;
        groups.set(key, {
          key,
          courseId: d.course?.courseId || sum?.courseId || 'COURSE',
          courseName: d.course?.courseName || sum?.courseName || 'General / Unassigned Course',
          instructorName:
            sum?.instructorName || d.course?.instructorName || 'Unassigned Instructor',
          summary: sum,
          items: [],
        });
      }
      groups.get(key)!.items.push(d);
    }

    return Array.from(groups.values());
  }, [doubts, courseSummaries]);

  const renderDoubtCard = (d: AdminDoubtRecord, showCourseMeta: boolean) => {
    const safeAttachment = getSafeHref(d.attachmentUrl);
    return (
      <div
        key={d._id}
        className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 text-xs"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-0.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
              {d.doubtId && (
                <span className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                  {d.doubtId}
                </span>
              )}
              {showCourseMeta && d.course && (
                <>
                  {d.doubtId && <span aria-hidden="true">·</span>}
                  <span className="font-mono text-indigo-600 dark:text-indigo-400">
                    {d.course.courseId} — {d.course.courseName}
                  </span>
                </>
              )}
              {d.moduleTitle && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Module: {d.moduleTitle}</span>
                </>
              )}
              {(d.topicTitle || d.topicId) && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Topic: {d.topicTitle || d.topicId}</span>
                </>
              )}
            </div>

            {d.subject && (
              <div className="font-semibold text-sm text-slate-900 dark:text-slate-100">
                {d.subject}
              </div>
            )}

            <div className="font-semibold text-slate-900 dark:text-slate-100">
              {d.student?.fullName || 'Student'}{' '}
              <span className="font-normal text-slate-500">
                ({d.student?.studentId} · {d.student?.email})
              </span>
            </div>
            <div className="text-[11px] text-slate-500 tabular-nums">
              Asked {formatDateTime(d.createdAt)}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <span className={`font-semibold ${getStatusColorClass(d.status)}`}>{d.status}</span>
            <select
              aria-label={`Change status for ${d.doubtId || d._id}`}
              disabled={busyId === d._id}
              value={d.status}
              onChange={(e) => handleMarkStatus(d._id, e.target.value as UnifiedDoubtStatus)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1 text-[11px] font-medium cursor-pointer"
            >
              <option value="Pending">Pending</option>
              <option value="In Progress">In Progress</option>
              <option value="Answered">Answered</option>
              <option value="Resolved">Resolved</option>
            </select>
            {d.status !== 'Resolved' ? (
              <button
                type="button"
                disabled={busyId === d._id}
                onClick={() => handleMarkStatus(d._id, 'Resolved')}
                className="inline-flex items-center gap-1 rounded-md border border-emerald-300 dark:border-emerald-800 px-2.5 py-1 font-medium text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 cursor-pointer"
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> Mark Resolved
              </button>
            ) : (
              <button
                type="button"
                disabled={busyId === d._id}
                onClick={() => handleMarkStatus(d._id, 'Pending')}
                className="inline-flex items-center gap-1 rounded-md border border-amber-300 dark:border-amber-800 px-2.5 py-1 font-medium text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reopen
              </button>
            )}
          </div>
        </div>

        <p className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
          {d.question}
        </p>

        {safeAttachment && (
          <div className="flex items-center gap-2 text-[11px]">
            <Paperclip className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
            <a
              href={safeAttachment}
              target="_blank"
              rel="noopener noreferrer"
              className="text-indigo-600 dark:text-indigo-400 hover:underline font-medium"
            >
              {d.attachmentName || 'View attached file / screenshot'}
            </a>
          </div>
        )}

        {d.replies.length > 0 && (
          <div className="space-y-1.5 rounded-lg border border-slate-200/70 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 p-3 divide-y divide-slate-200/70 dark:divide-slate-800">
            {d.replies.map((rep, idx) => (
              <div key={rep._id || idx} className={`text-[11px] ${idx > 0 ? 'pt-1.5' : ''}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                    {rep.authorName} (
                    {rep.authorType === 'staff' ? 'Instructor' : rep.authorType})
                  </span>
                  <span className="text-slate-400 tabular-nums">
                    {formatDateTime(rep.createdAt)}
                  </span>
                </div>
                <p className="mt-0.5 text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                  {rep.message}
                </p>
              </div>
            ))}
          </div>
        )}

        <div className="flex gap-2">
          <input
            type="text"
            value={replyDrafts[d._id] || ''}
            onChange={(e) =>
              setReplyDrafts((prev) => ({ ...prev, [d._id]: e.target.value }))
            }
            onKeyDown={(e) => {
              if (
                e.key === 'Enter' &&
                !e.shiftKey &&
                (replyDrafts[d._id] || '').trim() &&
                busyId !== d._id
              ) {
                e.preventDefault();
                void handleReply(d._id);
              }
            }}
            placeholder="Write an administrator reply..."
            className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5"
          />
          <button
            type="button"
            disabled={busyId === d._id || !(replyDrafts[d._id] || '').trim()}
            onClick={() => handleReply(d._id)}
            className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 font-medium text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
          >
            <Send className="h-3.5 w-3.5" /> Reply
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Student Doubts Inbox
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Overall and course-wise student questions across all LearnSphere courses
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-0.5 text-xs">
          <button
            type="button"
            onClick={() => {
              setPage(1);
              setViewMode('course-wise');
            }}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium cursor-pointer ${
              viewMode === 'course-wise'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <Layers className="h-3.5 w-3.5" /> Course-Wise View
          </button>
          <button
            type="button"
            onClick={() => {
              setPage(1);
              setViewMode('list');
            }}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium cursor-pointer ${
              viewMode === 'list'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <List className="h-3.5 w-3.5" /> All Doubts List
          </button>
        </div>
      </div>

      <Toast toast={toast} onDismiss={() => setToast(null)} />

      {/* Overall Doubts Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {(
          [
            { key: 'All', label: 'Overall Doubts', accent: 'text-slate-900 dark:text-slate-100' },
            { key: 'Pending', label: 'Pending', accent: 'text-amber-600 dark:text-amber-400' },
            { key: 'In Progress', label: 'In Progress', accent: 'text-sky-600 dark:text-sky-400' },
            { key: 'Answered', label: 'Answered', accent: 'text-indigo-600 dark:text-indigo-400' },
            { key: 'Resolved', label: 'Resolved', accent: 'text-emerald-600 dark:text-emerald-400' },
          ] as const
        ).map((item) => {
          const active = statusFilter === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                setPage(1);
                setStatusFilter(item.key);
              }}
              className={`rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                active
                  ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/20 dark:border-indigo-500'
                  : 'border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {item.label}
              </div>
              <div className={`mt-1 text-xl font-semibold tabular-nums ${item.accent}`}>
                {overallCounts[item.key] ?? 0}
              </div>
            </button>
          );
        })}
      </div>

      {/* Course-Wise Overall Doubts Breakdown */}
      {courseSummaries.length > 0 && (
        <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                Course-Wise Doubts Overview
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Click any course card to filter doubts for that course
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px]">
              {zeroDoubtCoursesCount > 0 && (
                <button
                  type="button"
                  onClick={() => setShowZeroCourses((prev) => !prev)}
                  className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 font-medium cursor-pointer"
                >
                  {showZeroCourses
                    ? 'Hide courses with 0 doubts'
                    : `Show all ${courseSummaries.length} active courses`}
                </button>
              )}
              {courseFilter && (
                <button
                  type="button"
                  onClick={() => {
                    setPage(1);
                    setCourseFilter('');
                  }}
                  className="font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                >
                  Clear Course Filter
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {visibleCourseSummaries.map((cs) => {
              const selected = courseFilter === cs._id;
              return (
                <button
                  key={cs._id}
                  type="button"
                  onClick={() => {
                    setPage(1);
                    setCourseFilter((prev) => (prev === cs._id ? '' : cs._id));
                  }}
                  className={`rounded-lg border p-3 text-left transition-colors cursor-pointer space-y-1.5 ${
                    selected
                      ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/20'
                      : 'border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[11px] font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                        {cs.courseId}
                      </div>
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {cs.courseName}
                      </div>
                    </div>
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums shrink-0">
                      {cs.total}
                    </span>
                  </div>

                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    Instructor: {cs.instructorName}
                    {cs.latestDoubtAt ? ` · Last: ${formatDate(cs.latestDoubtAt)}` : ''}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] tabular-nums">
                    <span className={cs.Pending > 0 ? 'font-semibold text-amber-600 dark:text-amber-400' : 'text-slate-400'}>
                      {cs.Pending} Pending
                    </span>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                    <span className={cs['In Progress'] > 0 ? 'font-medium text-sky-600 dark:text-sky-400' : 'text-slate-400'}>
                      {cs['In Progress']} In Progress
                    </span>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                    <span className={cs.Answered > 0 ? 'font-medium text-indigo-600 dark:text-indigo-400' : 'text-slate-400'}>
                      {cs.Answered} Answered
                    </span>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                    <span className={cs.Resolved > 0 ? 'font-medium text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}>
                      {cs.Resolved} Resolved
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 text-xs">
        <div className="inline-flex flex-wrap rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5">
          {(['All', 'Pending', 'In Progress', 'Answered', 'Resolved'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => {
                setPage(1);
                setStatusFilter(st);
              }}
              className={`rounded-md px-3 py-1.5 font-medium cursor-pointer tabular-nums ${
                statusFilter === st
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {st} ({overallCounts[st] ?? 0})
            </button>
          ))}
        </div>

        <select
          value={courseFilter}
          onChange={(e) => {
            setPage(1);
            setCourseFilter(e.target.value);
          }}
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5"
        >
          <option value="">All Courses</option>
          {courses.map((c) => (
            <option key={c._id} value={c._id}>
              {c.courseId} — {c.courseName}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 px-4 py-2.5 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-xs text-slate-500">
          Loading student doubts...
        </div>
      ) : doubts.length === 0 ? (
        <EmptyState
          icon={MessageSquare}
          title="No doubts found"
          description="No student course questions match the selected filters."
        />
      ) : viewMode === 'course-wise' ? (
        <div className="space-y-4">
          {groupedByCourse.map((group) => {
            const isCollapsed = Boolean(collapsedCourses[group.key]);
            return (
              <section
                key={group.key}
                className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 overflow-hidden"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-white dark:bg-slate-900 border-b border-slate-200/80 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => toggleCourseCollapse(group.key)}
                    className="flex items-center gap-2 text-left min-w-0 cursor-pointer"
                  >
                    {isCollapsed ? (
                      <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                          {group.courseId}
                        </span>
                        <span className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {group.courseName}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        Instructor: {group.instructorName} · {group.items.length}{' '}
                        {group.items.length === 1 ? 'doubt' : 'doubts'} shown
                        {group.summary
                          ? ` · Overall: ${group.summary.Pending} Pending · ${group.summary['In Progress']} In Progress · ${group.summary.Answered} Answered · ${group.summary.Resolved} Resolved`
                          : ''}
                      </div>
                    </div>
                  </button>

                  {group.key !== 'unassigned' && (
                    <button
                      type="button"
                      onClick={() => {
                        setPage(1);
                        setCourseFilter((prev) => (prev === group.key ? '' : group.key));
                      }}
                      className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer shrink-0"
                    >
                      {courseFilter === group.key ? 'Show All Courses' : 'Focus This Course'}
                    </button>
                  )}
                </div>

                {!isCollapsed && (
                  <div className="p-3.5 space-y-3">
                    {group.items.map((d) => renderDoubtCard(d, false))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      ) : (
        <div className="space-y-3">{doubts.map((d) => renderDoubtCard(d, true))}</div>
      )}

      <Pagination pagination={pagination} onPageChange={setPage} />
    </div>
  );
}

