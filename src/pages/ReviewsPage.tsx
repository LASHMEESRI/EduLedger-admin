import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Layers,
  List,
  MessageSquareQuote,
  Star,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';
import { Pagination } from '../components/ui/Pagination';
import { Toast, type ToastMessage } from '../components/ui/Toast';
import { apiRequest } from '../services/api';
import type { PaginationMeta } from '../types';
import { formatDate } from '../utils/formatters';

interface OverallReviewStats {
  total: number;
  avgRating: number;
  Pending: number;
  Approved: number;
  Rejected: number;
}

interface CourseReviewSummary {
  _id: string;
  courseId: string;
  courseName: string;
  instructorName: string;
  total: number;
  avgRating: number;
  Pending: number;
  Approved: number;
  Rejected: number;
  latestReviewAt: string | null;
}

interface ReviewRecord {
  _id: string;
  rating: number;
  headline: string;
  comment: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  rejectionReason?: string;
  createdAt: string;
  moderatedAt?: string | null;
  student: {
    _id: string;
    studentId: string;
    fullName: string;
    email?: string;
  } | null;
  course: {
    _id: string;
    courseId: string;
    courseName: string;
    instructorName?: string;
  } | null;
}

function getReviewStatusClass(status: ReviewRecord['status']): string {
  switch (status) {
    case 'Approved':
      return 'text-emerald-600 dark:text-emerald-400';
    case 'Rejected':
      return 'text-red-600 dark:text-red-400';
    case 'Pending':
    default:
      return 'text-amber-600 dark:text-amber-400';
  }
}

export function ReviewsPage() {
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [counts, setCounts] = useState({ All: 0, Pending: 0, Approved: 0, Rejected: 0 });
  const [overallStats, setOverallStats] = useState<OverallReviewStats>({
    total: 0,
    avgRating: 0,
    Pending: 0,
    Approved: 0,
    Rejected: 0,
  });
  const [courseSummaries, setCourseSummaries] = useState<CourseReviewSummary[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta | null>(null);
  const [activeTab, setActiveTab] = useState<'All' | 'Pending' | 'Approved' | 'Rejected'>('All');
  const [courseFilter, setCourseFilter] = useState('');
  const [viewMode, setViewMode] = useState<'course-wise' | 'list'>('course-wise');
  const [showZeroCourses, setShowZeroCourses] = useState(false);
  const [collapsedCourses, setCollapsedCourses] = useState<Record<string, boolean>>({});
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const [rejectTarget, setRejectTarget] = useState<ReviewRecord | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<ReviewRecord | null>(null);
  const [busy, setBusy] = useState(false);

  const fetchReviews = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const limit = viewMode === 'course-wise' ? '100' : '25';
      const params = new URLSearchParams({
        status: activeTab,
        page: String(page),
        limit,
      });
      if (courseFilter) params.set('courseId', courseFilter);

      const res = await apiRequest<{
        success: boolean;
        data: ReviewRecord[];
        counts: typeof counts;
        overallStats?: OverallReviewStats;
        courseSummaries?: CourseReviewSummary[];
        pagination: PaginationMeta;
      }>(`/api/reviews?${params}`);

      setReviews(res.data);
      setCounts({
        All: res.counts.All ?? res.overallStats?.total ?? res.data.length,
        Pending: res.counts.Pending ?? 0,
        Approved: res.counts.Approved ?? 0,
        Rejected: res.counts.Rejected ?? 0,
      });
      if (res.overallStats) {
        setOverallStats(res.overallStats);
      }
      if (Array.isArray(res.courseSummaries)) {
        setCourseSummaries(res.courseSummaries);
      }
      setPagination(res.pagination);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load reviews.');
    } finally {
      setLoading(false);
    }
  }, [activeTab, courseFilter, page, viewMode]);

  useEffect(() => {
    fetchReviews();
  }, [fetchReviews]);

  const handleApprove = async (rev: ReviewRecord) => {
    setBusy(true);
    try {
      await apiRequest(`/api/reviews/${rev._id}/approve`, { method: 'PATCH' });
      setToast({ type: 'success', text: 'Review approved for public LearnSphere display.' });
      await fetchReviews();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to approve review.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmReject = async () => {
    if (!rejectTarget) return;
    setBusy(true);
    try {
      await apiRequest(`/api/reviews/${rejectTarget._id}/reject`, {
        method: 'PATCH',
        body: JSON.stringify({ reason: rejectReason }),
      });
      setRejectTarget(null);
      setRejectReason('');
      setToast({ type: 'success', text: 'Review moved to Rejected.' });
      await fetchReviews();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reject review.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await apiRequest(`/api/reviews/${deleteTarget._id}`, { method: 'DELETE' });
      setDeleteTarget(null);
      setToast({ type: 'success', text: 'Review deleted.' });
      await fetchReviews();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete review.');
    } finally {
      setBusy(false);
    }
  };

  const toggleCourseCollapse = (key: string) => {
    setCollapsedCourses((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const visibleCourseSummaries = useMemo(() => {
    const withReviews = courseSummaries.filter((cs) => cs.total > 0);
    if (showZeroCourses || withReviews.length === 0) return courseSummaries;
    return withReviews;
  }, [courseSummaries, showZeroCourses]);

  const zeroReviewCoursesCount = useMemo(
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
        summary: CourseReviewSummary | null;
        items: ReviewRecord[];
      }
    >();

    for (const rev of reviews) {
      const key = rev.course?._id || 'platform';
      if (!groups.has(key)) {
        const sum = summaryLookup.get(key) || null;
        groups.set(key, {
          key,
          courseId: rev.course?.courseId || sum?.courseId || 'PLATFORM',
          courseName:
            rev.course?.courseName || sum?.courseName || 'General Platform Reviews',
          instructorName:
            sum?.instructorName || rev.course?.instructorName || 'LearnSphere Platform',
          summary: sum,
          items: [],
        });
      }
      groups.get(key)!.items.push(rev);
    }

    return Array.from(groups.values());
  }, [reviews, courseSummaries]);

  const renderReviewCard = (rev: ReviewRecord, showCourseMeta: boolean) => (
    <div
      key={rev._id}
      className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5 text-xs"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 font-semibold text-amber-500 tabular-nums">
              <Star className="h-3.5 w-3.5 fill-amber-400" />
              <span>{rev.rating}/5</span>
            </span>
            <span className="font-semibold text-sm text-slate-900 dark:text-slate-100">
              {rev.headline}
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
            <span className={`font-semibold text-[11px] ${getReviewStatusClass(rev.status)}`}>
              {rev.status}
            </span>
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            By {rev.student?.fullName || 'Student'} ({rev.student?.studentId})
            {showCourseMeta
              ? ` · ${
                  rev.course
                    ? `${rev.course.courseId} — ${rev.course.courseName}`
                    : 'Platform Review'
                }`
              : ''}{' '}
            · {formatDate(rev.createdAt)}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {rev.status !== 'Approved' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => handleApprove(rev)}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 font-medium text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
            >
              <CheckCircle2 className="h-3.5 w-3.5" /> Approve
            </button>
          )}
          {rev.status !== 'Rejected' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setRejectTarget(rev);
                setRejectReason(rev.rejectionReason || '');
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-amber-300 dark:border-amber-800 px-2.5 py-1.5 font-medium text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30 cursor-pointer"
            >
              <XCircle className="h-3.5 w-3.5" /> Reject
            </button>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => setDeleteTarget(rev)}
            title="Delete review"
            className="rounded-lg border border-slate-200 dark:border-slate-700 p-1.5 text-slate-500 hover:text-red-600 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{rev.comment}</p>

      {rev.status === 'Rejected' && rev.rejectionReason && (
        <div className="text-[11px] text-red-600 dark:text-red-400">
          Rejection Reason: {rev.rejectionReason}
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Student Reviews &amp; Moderation
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Overall ratings and course-wise student reviews moderation for LearnSphere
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
            <List className="h-3.5 w-3.5" /> All Reviews List
          </button>
        </div>
      </div>

      <Toast toast={toast} onDismiss={() => setToast(null)} />

      {/* Overall Review KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <button
          type="button"
          onClick={() => {
            setPage(1);
            setActiveTab('All');
          }}
          className={`rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
            activeTab === 'All'
              ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/20'
              : 'border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
          }`}
        >
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Total Reviews
          </div>
          <div className="mt-1 text-xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
            {overallStats.total}
          </div>
        </button>

        <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Overall Avg Rating
          </div>
          <div className="mt-1 flex items-center gap-1.5 text-xl font-semibold text-amber-500 tabular-nums">
            <Star className="h-4 w-4 fill-amber-400" />
            <span>{overallStats.total > 0 ? overallStats.avgRating.toFixed(1) : '—'}</span>
            <span className="text-xs font-normal text-slate-400">/ 5</span>
          </div>
        </div>

        {(
          [
            { key: 'Pending', label: 'Pending Review', accent: 'text-amber-600 dark:text-amber-400' },
            { key: 'Approved', label: 'Approved (Live)', accent: 'text-emerald-600 dark:text-emerald-400' },
            { key: 'Rejected', label: 'Rejected', accent: 'text-red-600 dark:text-red-400' },
          ] as const
        ).map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => {
              setPage(1);
              setActiveTab(item.key);
            }}
            className={`rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
              activeTab === item.key
                ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/20'
                : 'border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {item.label}
            </div>
            <div className={`mt-1 text-xl font-semibold tabular-nums ${item.accent}`}>
              {overallStats[item.key] ?? 0}
            </div>
          </button>
        ))}
      </div>

      {/* Course-Wise Overall Reviews Breakdown */}
      {courseSummaries.length > 0 && (
        <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                Course-Wise Ratings &amp; Reviews Summary
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Select any course card to filter student feedback for that course
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px]">
              {zeroReviewCoursesCount > 0 && (
                <button
                  type="button"
                  onClick={() => setShowZeroCourses((prev) => !prev)}
                  className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 font-medium cursor-pointer"
                >
                  {showZeroCourses
                    ? 'Hide courses with 0 reviews'
                    : `Show all ${courseSummaries.length} courses & platform`}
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
                    <div className="inline-flex items-center gap-1 text-xs font-semibold text-amber-500 tabular-nums shrink-0">
                      <Star className="h-3.5 w-3.5 fill-amber-400" />
                      <span>{cs.total > 0 ? cs.avgRating.toFixed(1) : '—'}</span>
                    </div>
                  </div>

                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {cs.instructorName} · {cs.total} {cs.total === 1 ? 'review' : 'reviews'}
                    {cs.latestReviewAt ? ` · Last: ${formatDate(cs.latestReviewAt)}` : ''}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] tabular-nums">
                    <span className={cs.Pending > 0 ? 'font-semibold text-amber-600 dark:text-amber-400' : 'text-slate-400'}>
                      {cs.Pending} Pending
                    </span>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                    <span className={cs.Approved > 0 ? 'font-medium text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}>
                      {cs.Approved} Approved
                    </span>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                    <span className={cs.Rejected > 0 ? 'font-medium text-red-600 dark:text-red-400' : 'text-slate-400'}>
                      {cs.Rejected} Rejected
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
          {(['All', 'Pending', 'Approved', 'Rejected'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => {
                setPage(1);
                setActiveTab(tab);
              }}
              className={`rounded-md px-3 py-1.5 font-medium transition-colors cursor-pointer tabular-nums ${
                activeTab === tab
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {tab} ({counts[tab] ?? 0})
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
          <option value="">All Courses &amp; Platform</option>
          {courseSummaries.map((cs) => (
            <option key={cs._id} value={cs._id}>
              {cs.courseId} — {cs.courseName} ({cs.total})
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
          Loading reviews...
        </div>
      ) : reviews.length === 0 ? (
        <EmptyState
          icon={MessageSquareQuote}
          title={`No ${activeTab === 'All' ? '' : `${activeTab.toLowerCase()} `}reviews`}
          description="Student course and platform reviews submitted through LearnSphere appear here."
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
                        {group.summary && group.summary.total > 0 && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-500 tabular-nums">
                            <Star className="h-3.5 w-3.5 fill-amber-400" />
                            {group.summary.avgRating.toFixed(1)}/5
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {group.instructorName} · {group.items.length}{' '}
                        {group.items.length === 1 ? 'review' : 'reviews'} shown
                        {group.summary
                          ? ` · Overall: ${group.summary.Pending} Pending · ${group.summary.Approved} Approved · ${group.summary.Rejected} Rejected`
                          : ''}
                      </div>
                    </div>
                  </button>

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
                </div>

                {!isCollapsed && (
                  <div className="p-3.5 space-y-3">
                    {group.items.map((rev) => renderReviewCard(rev, false))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      ) : (
        <div className="space-y-3">{reviews.map((rev) => renderReviewCard(rev, true))}</div>
      )}

      <Pagination pagination={pagination} onPageChange={setPage} />

      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title="Reject Review"
        subtitle={rejectTarget?.headline}
        maxWidthClass="max-w-md"
      >
        <div className="space-y-3 text-xs">
          <label className="block font-medium">Optional Rejection Reason</label>
          <textarea
            rows={3}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Reason for rejecting this review (e.g., spam, off-topic)..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2.5"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRejectTarget(null)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleConfirmReject}
              className="rounded-lg bg-amber-600 px-4 py-1.5 font-medium text-white hover:bg-amber-700 disabled:opacity-50 cursor-pointer"
            >
              Confirm Reject
            </button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={busy}
        tone="danger"
        title="Delete Review Permanently?"
        message={`Delete the review "${deleteTarget?.headline}" permanently? This action cannot be undone.`}
        confirmLabel="Delete Review"
      />
    </div>
  );
}
