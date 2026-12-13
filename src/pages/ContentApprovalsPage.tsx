import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Code2,
  ExternalLink,
  FileCheck2,
  FileText,
  Lightbulb,
  PlayCircle,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { EmptyState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';
import { Pagination } from '../components/ui/Pagination';
import { Toast, type ToastMessage } from '../components/ui/Toast';
import { apiRequest } from '../services/api';
import type { CourseItem, CourseModuleItem, PaginationMeta } from '../types';
import { formatDateTime } from '../utils/formatters';

interface ContentApprovalRecord {
  _id: string;
  requestId: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  changeSummary: string;
  adminNote: string;
  proposedVideoUrl: string;
  proposedModules: CourseModuleItem[];
  proposedModuleCount: number;
  proposedTopicCount: number;
  createdAt: string;
  reviewedAt: string | null;
  reviewedBy: {
    _id: string;
    adminId: string;
    fullName: string;
  } | null;
  staff: {
    _id: string;
    staffId: string;
    fullName: string;
    email: string;
    handlingSubject: string;
  } | null;
  course: {
    _id: string;
    courseId: string;
    courseName: string;
    category: string;
    track: string;
    level: string;
    status: string;
    isPublished: boolean;
    currentVideoUrl: string;
    currentModuleCount: number;
    currentTopicCount: number;
  } | null;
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

export function ContentApprovalsPage() {
  const [requests, setRequests] = useState<ContentApprovalRecord[]>([]);
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [counts, setCounts] = useState({ Pending: 0, Approved: 0, Rejected: 0, All: 0 });
  const [pagination, setPagination] = useState<PaginationMeta | null>(null);
  const [statusTab, setStatusTab] = useState<'Pending' | 'Approved' | 'Rejected' | 'All'>('Pending');
  const [courseFilter, setCourseFilter] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [rejectTarget, setRejectTarget] = useState<ContentApprovalRecord | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        status: statusTab,
        page: String(page),
        limit: '20',
      });
      if (courseFilter) params.set('courseId', courseFilter);

      const [reqRes, crsRes] = await Promise.all([
        apiRequest<{
          success: boolean;
          data: ContentApprovalRecord[];
          counts: typeof counts;
          pagination: PaginationMeta;
        }>(`/api/content-requests?${params}`),
        apiRequest<{ success: boolean; data: CourseItem[] }>('/api/courses?deleted=0'),
      ]);
      setRequests(reqRes.data || []);
      if (reqRes.counts) setCounts(reqRes.counts);
      setPagination(reqRes.pagination || null);
      setCourses(crsRes.data || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load content approval requests.');
    } finally {
      setLoading(false);
    }
  }, [statusTab, courseFilter, page]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleApprove = async (reqItem: ContentApprovalRecord) => {
    setBusyId(reqItem._id);
    setError(null);
    try {
      const res = await apiRequest<{ success: boolean; message?: string }>(
        `/api/content-requests/${reqItem._id}/approve`,
        { method: 'PATCH', body: JSON.stringify({}) }
      );
      setToast({
        type: 'success',
        text: res.message || `Approved ${reqItem.requestId} and published changes to course.`,
      });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to approve content request.');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmReject = async () => {
    if (!rejectTarget) return;
    setBusyId(rejectTarget._id);
    setError(null);
    try {
      const res = await apiRequest<{ success: boolean; message?: string }>(
        `/api/content-requests/${rejectTarget._id}/reject`,
        {
          method: 'PATCH',
          body: JSON.stringify({ adminNote: rejectReason }),
        }
      );
      setToast({
        type: 'success',
        text: res.message || `Rejected ${rejectTarget.requestId}.`,
      });
      setRejectTarget(null);
      setRejectReason('');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reject content request.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
          Staff Course Content Approvals
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Review curriculum, study notes, video, and resource updates proposed by assigned instructors before publishing live to LearnSphere
        </p>
      </div>

      <Toast toast={toast} onDismiss={() => setToast(null)} />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 text-xs">
        <div className="inline-flex flex-wrap rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5">
          {(['Pending', 'Approved', 'Rejected', 'All'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => {
                setPage(1);
                setStatusTab(tab);
              }}
              className={`rounded-md px-3 py-1.5 font-medium tabular-nums cursor-pointer ${
                statusTab === tab
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400'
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
          Loading content change requests...
        </div>
      ) : requests.length === 0 ? (
        <EmptyState
          icon={FileCheck2}
          title={`No ${statusTab === 'All' ? '' : statusTab.toLowerCase() + ' '}content requests`}
          description="When faculty submit edits to their assigned course materials, requests appear here for administrator approval."
        />
      ) : (
        <div className="space-y-3.5">
          {requests.map((reqItem) => {
            const isExpanded = expandedId === reqItem._id;
            const safeProposedVideo = getSafeHref(reqItem.proposedVideoUrl);
            return (
              <div
                key={reqItem._id}
                className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3 text-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                      <span className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                        {reqItem.requestId}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-slate-700 dark:text-slate-300">
                        {reqItem.course?.courseId} — {reqItem.course?.courseName}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-semibold ${
                          reqItem.status === 'Approved'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : reqItem.status === 'Rejected'
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {reqItem.status}
                      </span>
                    </div>

                    <div className="font-semibold text-sm text-slate-900 dark:text-slate-100">
                      Submitted by {reqItem.staff?.fullName || 'Staff'}{' '}
                      <span className="font-normal text-xs text-slate-500">
                        ({reqItem.staff?.staffId} · {reqItem.staff?.handlingSubject})
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        Requested {formatDateTime(reqItem.createdAt)}
                      </span>
                      <span>
                        Live: {reqItem.course?.currentModuleCount ?? 0}M /{' '}
                        {reqItem.course?.currentTopicCount ?? 0}T → Proposed:{' '}
                        {reqItem.proposedModuleCount}M / {reqItem.proposedTopicCount}T
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : reqItem._id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      {isExpanded ? (
                        <ChevronDown className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5" />
                      )}
                      <span>{isExpanded ? 'Hide Proposed Content' : 'Inspect Proposed Content'}</span>
                    </button>

                    {reqItem.status === 'Pending' && (
                      <>
                        <button
                          type="button"
                          disabled={busyId === reqItem._id}
                          onClick={() => handleApprove(reqItem)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 font-medium text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Approve &amp; Apply</span>
                        </button>
                        <button
                          type="button"
                          disabled={busyId === reqItem._id}
                          onClick={() => {
                            setRejectTarget(reqItem);
                            setRejectReason('');
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-300 dark:border-red-800 px-3 py-1.5 font-medium text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/30 disabled:opacity-50 cursor-pointer"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>Reject</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {reqItem.changeSummary && (
                  <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-slate-700 dark:text-slate-300">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      Instructor Summary:{' '}
                    </span>
                    {reqItem.changeSummary}
                  </div>
                )}

                {reqItem.status !== 'Pending' && (
                  <div className="text-[11px] text-slate-500">
                    {reqItem.status} by {reqItem.reviewedBy?.fullName || 'Administrator'} on{' '}
                    {formatDateTime(reqItem.reviewedAt)}
                    {reqItem.adminNote ? ` · Note: "${reqItem.adminNote}"` : ''}
                  </div>
                )}

                {isExpanded && (
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-3">
                    {safeProposedVideo && (
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <PlayCircle className="h-3.5 w-3.5 text-indigo-600" />
                        <span className="font-semibold">Proposed Course Video:</span>
                        <a
                          href={safeProposedVideo}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1"
                        >
                          <span>{reqItem.proposedVideoUrl}</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    )}

                    <div className="space-y-2.5">
                      {reqItem.proposedModules.map((mod, mIdx) => (
                        <div
                          key={mod.moduleId || mIdx}
                          className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 p-3.5 space-y-2.5"
                        >
                          <div>
                            <div className="font-semibold text-slate-900 dark:text-slate-100">
                              Module {mIdx + 1}: {mod.title}
                            </div>
                            {mod.description && (
                              <p className="text-[11px] text-slate-500 mt-0.5">{mod.description}</p>
                            )}
                          </div>

                          <div className="space-y-2">
                            {(mod.topics || []).map((topic, tIdx) => {
                              const safeTopicVideo = getSafeHref(topic.videoUrl);
                              return (
                                <div
                                  key={topic.topicId || tIdx}
                                  className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 space-y-2"
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="font-semibold text-slate-900 dark:text-slate-100">
                                      {mIdx + 1}.{tIdx + 1} {topic.title}
                                    </div>
                                    <span className="font-mono text-[11px] text-slate-500">
                                      {topic.duration || 'Flexible'}
                                    </span>
                                  </div>

                                  {topic.summary && (
                                    <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                                      {topic.summary}
                                    </p>
                                  )}

                                  {safeTopicVideo && (
                                    <div className="text-[11px]">
                                      <a
                                        href={safeTopicVideo}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 hover:underline"
                                      >
                                        <PlayCircle className="h-3 w-3" />
                                        <span>Topic Video</span>
                                      </a>
                                    </div>
                                  )}

                                  {topic.studyNotes?.length > 0 && (
                                    <div className="space-y-1">
                                      <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                                        <FileText className="h-3 w-3" />
                                        <span>Study Notes ({topic.studyNotes.length})</span>
                                      </div>
                                      <div className="pl-3 space-y-1">
                                        {topic.studyNotes.map((n, ni) => (
                                          <div key={n.noteId || ni}>
                                            <span className="font-medium">{n.title}: </span>
                                            <span className="text-slate-600 dark:text-slate-400 whitespace-pre-wrap">
                                              {n.content}
                                            </span>
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  )}

                                  {topic.keyConcepts?.length > 0 && (
                                    <div className="space-y-1">
                                      <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                                        <Lightbulb className="h-3 w-3" />
                                        <span>Key Concepts ({topic.keyConcepts.length})</span>
                                      </div>
                                      <ul className="pl-5 list-disc text-slate-600 dark:text-slate-300">
                                        {topic.keyConcepts.map((kc, ki) => (
                                          <li key={kc.conceptId || ki}>
                                            {kc.title && <strong>{kc.title}: </strong>}
                                            {kc.content}
                                          </li>
                                        ))}
                                      </ul>
                                    </div>
                                  )}

                                  {topic.practicalExample?.content && (
                                    <div className="rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-2">
                                      <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 mb-0.5">
                                        <Code2 className="h-3 w-3" />
                                        <span>{topic.practicalExample.label || 'Example'}</span>
                                      </div>
                                      <div className="font-mono text-[11px] text-slate-600 dark:text-slate-400 whitespace-pre-wrap">
                                        {topic.practicalExample.content}
                                      </div>
                                    </div>
                                  )}

                                  {topic.resources && topic.resources.length > 0 && (
                                    <div className="flex flex-wrap gap-2 pt-1">
                                      {topic.resources.map((res, ri) => {
                                        const safeRes = getSafeHref(res.url);
                                        if (!safeRes) return null;
                                        return (
                                          <a
                                            key={res.resourceId || ri}
                                            href={safeRes}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-1 rounded border border-slate-200 dark:border-slate-700 px-2 py-1 text-[11px] font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                                          >
                                            <span>
                                              {res.type}: {res.title}
                                            </span>
                                            <ExternalLink className="h-3 w-3" />
                                          </a>
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Pagination pagination={pagination} onPageChange={setPage} />

      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title="Reject Content Alteration Request"
        subtitle={`${rejectTarget?.requestId} — ${rejectTarget?.course?.courseName || ''}`}
        maxWidthClass="max-w-md"
      >
        <div className="space-y-3 text-xs">
          <label className="block font-medium">Feedback / Reason for Instructor</label>
          <textarea
            rows={3}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Explain what needs to be adjusted before approval..."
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
              disabled={busyId === rejectTarget?._id}
              onClick={handleConfirmReject}
              className="rounded-lg bg-red-600 px-4 py-1.5 font-medium text-white hover:bg-red-700 disabled:opacity-50 cursor-pointer"
            >
              Confirm Reject
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
