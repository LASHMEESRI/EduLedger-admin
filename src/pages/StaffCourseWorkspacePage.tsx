import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Clock,
  Code2,
  Edit3,
  ExternalLink,
  FileText,
  Layers,
  Lightbulb,
  MessageSquare,
  PlayCircle,
  Plus,
  RotateCcw,
  Save,
  Search,
  Star,
  Trash2,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { StaffDoubtCard } from '../components/staff/StaffDoubtCard';
import { StaffStudentDetailModal } from '../components/staff/StaffStudentDetailModal';
import { Toast, type ToastMessage } from '../components/ui/Toast';
import { staffApiRequest } from '../context/StaffAuthContext';
import type { CourseModuleItem, CourseTopicItem, TopicResourceItem } from '../types';
import type { DoubtWorkflowStatus, StaffCourseWorkspaceData } from '../types/staffPortal';
import { formatDate, formatDateTime } from '../utils/formatters';

type WorkspaceTab = 'info' | 'curriculum' | 'students' | 'doubts' | 'feedback';

function getSafeUrl(raw: string): string | null {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
      ? parsed.toString()
      : null;
  } catch {
    return null;
  }
}

export function StaffCourseWorkspacePage() {
  const { courseId } = useParams<{ courseId: string }>();
  const [course, setCourse] = useState<StaffCourseWorkspaceData | null>(null);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('curriculum');
  const [selectedModuleIdx, setSelectedModuleIdx] = useState(0);
  const [studentSearch, setStudentSearch] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [busyDoubtId, setBusyDoubtId] = useState<string | null>(null);

  // Authorized Staff Content Editing State (submitted for Admin Approval)
  const [editingContent, setEditingContent] = useState(false);
  const [draftVideoUrl, setDraftVideoUrl] = useState('');
  const [draftModules, setDraftModules] = useState<CourseModuleItem[]>([]);
  const [changeSummary, setChangeSummary] = useState('');
  const [savingContent, setSavingContent] = useState(false);
  const [withdrawingId, setWithdrawingId] = useState<string | null>(null);

  const loadCourse = useCallback(async () => {
    if (!courseId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await staffApiRequest<{
        success: boolean;
        data: StaffCourseWorkspaceData;
      }>(`/api/staff-portal/courses/${encodeURIComponent(courseId)}`);
      setCourse(res.data);
      setDraftVideoUrl(res.data.videoUrl || '');
      setDraftModules(structuredClone(res.data.modules || []));
      setSelectedModuleIdx((prev) =>
        prev < (res.data.modules?.length || 0) ? prev : 0
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load course workspace.');
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    void loadCourse();
  }, [loadCourse]);

  const handleDoubtReply = async (
    doubtId: string,
    message: string,
    nextStatus?: DoubtWorkflowStatus
  ) => {
    setBusyDoubtId(doubtId);
    try {
      await staffApiRequest(`/api/staff-portal/doubts/${doubtId}/reply`, {
        method: 'POST',
        body: JSON.stringify({ message, status: nextStatus }),
      });
      setToast({ type: 'success', text: 'Reply posted to student doubt.' });
      await loadCourse();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to post reply.');
    } finally {
      setBusyDoubtId(null);
    }
  };

  const handleDoubtStatus = async (doubtId: string, status: DoubtWorkflowStatus) => {
    setBusyDoubtId(doubtId);
    try {
      await staffApiRequest(`/api/staff-portal/doubts/${doubtId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setToast({ type: 'success', text: `Doubt updated to ${status}.` });
      await loadCourse();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update doubt status.');
    } finally {
      setBusyDoubtId(null);
    }
  };

  const updateDraftTopic = (
    mIdx: number,
    tIdx: number,
    updater: (t: CourseTopicItem) => CourseTopicItem
  ) => {
    setDraftModules((prev) =>
      prev.map((m, mi) =>
        mi !== mIdx
          ? m
          : {
              ...m,
              topics: m.topics.map((t, ti) => (ti !== tIdx ? t : updater(t))),
            }
      )
    );
  };

  const handleSaveMaterials = async () => {
    if (!course) return;
    setSavingContent(true);
    setError(null);
    try {
      const res = await staffApiRequest<{ success: boolean; message?: string }>(
        `/api/staff-portal/courses/${course._id}/content`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            videoUrl: draftVideoUrl,
            modules: draftModules,
            changeSummary: changeSummary.trim(),
          }),
        }
      );
      setToast({
        type: 'success',
        text:
          res.message ||
          'Content changes submitted for Administrator approval.',
      });
      setEditingContent(false);
      setChangeSummary('');
      await loadCourse();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to submit content alteration request.'
      );
    } finally {
      setSavingContent(false);
    }
  };

  const handleWithdrawPending = async (requestId: string) => {
    setWithdrawingId(requestId);
    setError(null);
    try {
      await staffApiRequest(`/api/staff-portal/content-requests/${requestId}`, {
        method: 'DELETE',
      });
      setToast({ type: 'success', text: 'Pending content change request withdrawn.' });
      await loadCourse();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to withdraw content request.'
      );
    } finally {
      setWithdrawingId(null);
    }
  };

  if (loading) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-xs text-slate-500">
        Loading assigned course workspace...
      </div>
    );
  }

  if (error && !course) {
    return (
      <div className="space-y-4">
        <Link
          to="/staff/courses"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to My Courses
        </Link>
        <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 p-6 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      </div>
    );
  }

  if (!course) return null;

  const displayedModules = editingContent ? draftModules : course.modules;
  const activeModule = displayedModules[selectedModuleIdx] || displayedModules[0] || null;
  const filteredStudents = course.students.filter((st) => {
    if (!studentSearch.trim()) return true;
    const q = studentSearch.toLowerCase();
    return (
      st.fullName.toLowerCase().includes(q) ||
      st.email.toLowerCase().includes(q) ||
      st.studentId.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <Link
            to="/staff/courses"
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-teal-700 dark:hover:text-teal-400"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to My Courses
          </Link>
          <div className="text-[11px] font-mono text-teal-700 dark:text-teal-400">
            {course.courseId} · {course.category} · {course.track} · {course.level} · {course.status}
          </div>
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
            {course.courseName}
          </h2>
        </div>

        <div className="inline-flex flex-wrap rounded-lg bg-slate-100 dark:bg-slate-800 p-1 text-xs">
          {(
            [
              { id: 'info', label: 'Course Info', icon: BookOpen },
              {
                id: 'curriculum',
                label: `Modules & Materials (${course.moduleCount})`,
                icon: Layers,
              },
              {
                id: 'students',
                label: `Students (${course.students.length})`,
                icon: Users,
              },
              {
                id: 'doubts',
                label: `Doubts (${course.doubts.length})`,
                icon: MessageSquare,
              },
              {
                id: 'feedback',
                label: `Feedback (${course.reviews.length})`,
                icon: Star,
              },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium whitespace-nowrap cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <Toast toast={toast} onDismiss={() => setToast(null)} />

      {error && (
        <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 px-4 py-2.5 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {/* TAB 1: Course Information */}
      {activeTab === 'info' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
          <div className="lg:col-span-7 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <h3 className="font-display text-sm font-semibold">Course Overview</h3>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
              {course.description || 'No description provided for this course.'}
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div>
                <div className="text-[11px] text-slate-500">Course ID</div>
                <div className="font-mono font-semibold">{course.courseId}</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Duration</div>
                <div className="font-medium">{course.duration || 'Self-paced'}</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Assigned Date</div>
                <div className="font-medium">{formatDate(course.assignedAt)}</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Modules & Topics</div>
                <div className="font-medium tabular-nums">
                  {course.moduleCount} modules · {course.totalTopics} topics
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Enrolled Students</div>
                <div className="font-medium tabular-nums">{course.students.length} learners</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Catalog Visibility</div>
                <div className="font-medium">
                  {course.isPublished ? 'Published to LearnSphere' : 'Draft / Internal'}
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="flex items-center gap-2 font-display text-sm font-semibold">
              <PlayCircle className="h-4 w-4 text-teal-600" />
              <span>Course Introduction Video</span>
            </div>
            <div className="aspect-video w-full overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-950">
              <iframe
                src={course.embedUrl}
                title={`${course.courseName} preview`}
                className="h-full w-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
            <div className="text-[11px] text-slate-500 truncate">
              Source URL: {course.videoUrl}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Modules, Topics & Learning Materials (with Admin Approval Workflow) */}
      {activeTab === 'curriculum' && (() => {
        const requests = course.contentRequests || [];
        const pendingRequest = requests.find((r) => r.status === 'Pending') || null;
        const latestReviewed = requests.find((r) => r.status !== 'Pending') || null;

        return (
          <div className="space-y-4 text-xs">
            {pendingRequest && (
              <div className="rounded-xl border border-amber-300/80 dark:border-amber-800/70 bg-amber-50/80 dark:bg-amber-950/30 p-4 flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="inline-flex items-center gap-1.5 font-semibold text-amber-900 dark:text-amber-200">
                    <Clock className="h-3.5 w-3.5 shrink-0" />
                    <span>Pending Administrator Approval · {pendingRequest.requestId}</span>
                  </div>
                  <p className="text-[11px] text-amber-800 dark:text-amber-300">
                    Submitted {formatDateTime(pendingRequest.createdAt)}. Live student curriculum remains unchanged until approved by the Admin.
                    {pendingRequest.changeSummary ? ` Summary: "${pendingRequest.changeSummary}"` : ''}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setDraftVideoUrl(pendingRequest.proposedVideoUrl || course.videoUrl || '');
                      setDraftModules(structuredClone(pendingRequest.proposedModules || []));
                      setChangeSummary(pendingRequest.changeSummary || '');
                      setEditingContent(true);
                    }}
                    className="rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-medium text-amber-900 dark:text-amber-200 hover:bg-amber-100/60 cursor-pointer"
                  >
                    Edit Pending Proposal
                  </button>
                  <button
                    type="button"
                    disabled={withdrawingId === pendingRequest._id}
                    onClick={() => handleWithdrawPending(pendingRequest._id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-300 dark:border-red-800 bg-white dark:bg-slate-900 px-3 py-1.5 font-medium text-red-700 dark:text-red-300 hover:bg-red-50 disabled:opacity-50 cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Withdraw</span>
                  </button>
                </div>
              </div>
            )}

            {!pendingRequest && latestReviewed && (
              <div
                className={`rounded-xl border px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-[11px] ${
                  latestReviewed.status === 'Approved'
                    ? 'border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/70 dark:bg-emerald-950/20 text-emerald-800 dark:text-emerald-300'
                    : 'border-red-200 dark:border-red-900/70 bg-red-50/70 dark:bg-red-950/20 text-red-800 dark:text-red-300'
                }`}
              >
                <div className="inline-flex items-center gap-2">
                  {latestReviewed.status === 'Approved' ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <XCircle className="h-3.5 w-3.5 shrink-0" />
                  )}
                  <span>
                    Last request <strong>{latestReviewed.requestId}</strong> was{' '}
                    <strong>{latestReviewed.status}</strong>
                    {latestReviewed.reviewedByName ? ` by ${latestReviewed.reviewedByName}` : ''}
                    {latestReviewed.reviewedAt ? ` on ${formatDateTime(latestReviewed.reviewedAt)}` : ''}
                    {latestReviewed.adminNote ? ` — "${latestReviewed.adminNote}"` : ''}
                  </span>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3">
              <div>
                <div className="font-semibold text-slate-900 dark:text-slate-100">
                  Course Curriculum &amp; Learning Materials
                </div>
                <div className="text-[11px] text-slate-500">
                  Propose module, topic, study note, key concept, video, or resource alterations. Changes go live after Admin approval.
                </div>
              </div>

              {!editingContent ? (
                <button
                  type="button"
                  onClick={() => {
                    setDraftVideoUrl(course.videoUrl || '');
                    setDraftModules(structuredClone(course.modules || []));
                    setChangeSummary('');
                    setEditingContent(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-teal-600 px-3 py-1.5 font-medium text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/30 whitespace-nowrap cursor-pointer"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  <span>Propose Content Alterations</span>
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingContent(false);
                      setDraftVideoUrl(course.videoUrl || '');
                      setDraftModules(structuredClone(course.modules || []));
                      setChangeSummary('');
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 font-medium text-slate-600 dark:text-slate-300 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" /> Cancel
                  </button>
                  <button
                    type="button"
                    disabled={savingContent}
                    onClick={handleSaveMaterials}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-1.5 font-medium text-white hover:bg-teal-700 disabled:opacity-50 cursor-pointer"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>
                      {savingContent ? 'Submitting...' : 'Submit for Admin Approval'}
                    </span>
                  </button>
                </div>
              )}
            </div>

            {editingContent && (
              <div className="rounded-xl border border-teal-200 dark:border-teal-900/70 bg-white dark:bg-slate-900 p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Course Overview Video URL (YouTube)
                  </label>
                  <input
                    type="url"
                    value={draftVideoUrl}
                    onChange={(e) => setDraftVideoUrl(e.target.value)}
                    placeholder="https://youtu.be/..."
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs focus:outline-none focus:border-teal-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Change Summary for Administrator Review
                  </label>
                  <input
                    type="text"
                    value={changeSummary}
                    onChange={(e) => setChangeSummary(e.target.value)}
                    placeholder="e.g., Added Module 2 practice PDF and updated Hooks notes"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs focus:outline-none focus:border-teal-500"
                  />
                </div>
              </div>
            )}

            {displayedModules.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center text-slate-500 space-y-3">
                <p>No curriculum modules have been added to this course yet.</p>
                {editingContent && (
                  <button
                    type="button"
                    onClick={() => {
                      const nextIdx = draftModules.length + 1;
                      setDraftModules([
                        {
                          moduleId: `MOD-${nextIdx}`,
                          title: `Module ${nextIdx}`,
                          description: '',
                          order: nextIdx,
                          topics: [
                            {
                              topicId: `TOP-${nextIdx}-1`,
                              title: 'Introduction Topic',
                              duration: '20 mins',
                              summary: '',
                              order: 1,
                              studyNotes: [],
                              keyConcepts: [],
                              practicalExamples: [],
                              resources: [],
                            },
                          ],
                        },
                      ]);
                      setSelectedModuleIdx(0);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-2 font-medium text-white hover:bg-teal-700 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add First Module
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Module Selector Sidebar */}
                <div className="lg:col-span-4 space-y-2">
                  {displayedModules.map((mod, mIdx) => (
                    <button
                      key={mod.moduleId}
                      type="button"
                      onClick={() => setSelectedModuleIdx(mIdx)}
                      className={`w-full text-left rounded-xl border p-3.5 transition-colors cursor-pointer ${
                        selectedModuleIdx === mIdx
                          ? 'border-teal-500 bg-teal-50/70 dark:bg-teal-950/30'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <div className="text-[11px] font-mono text-teal-700 dark:text-teal-400">
                        Module {mod.order} · {mod.moduleId}
                      </div>
                      <div className="mt-0.5 font-semibold text-sm text-slate-900 dark:text-slate-100">
                        {mod.title}
                      </div>
                      <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
                        {mod.topics.length} topic{mod.topics.length === 1 ? '' : 's'}
                      </div>
                    </button>
                  ))}

                  {editingContent && (
                    <button
                      type="button"
                      onClick={() => {
                        const nextOrder = draftModules.length + 1;
                        setDraftModules((prev) => [
                          ...prev,
                          {
                            moduleId: `MOD-${Date.now().toString().slice(-4)}-${nextOrder}`,
                            title: `Module ${nextOrder}`,
                            description: '',
                            order: nextOrder,
                            topics: [],
                          },
                        ]);
                        setSelectedModuleIdx(draftModules.length);
                      }}
                      className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-teal-400 dark:border-teal-700 py-2.5 font-medium text-teal-700 dark:text-teal-300 hover:bg-teal-50/50 dark:hover:bg-teal-950/20 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add Module
                    </button>
                  )}
                </div>

                {/* Active Module Details & Topics */}
                {activeModule && (
                  <div className="lg:col-span-8 space-y-4">
                    <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-[11px] font-mono text-slate-500">
                          Module {activeModule.order} · {activeModule.moduleId}
                        </div>
                        {editingContent && draftModules.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              setDraftModules((prev) =>
                                prev
                                  .filter((_, mi) => mi !== selectedModuleIdx)
                                  .map((m, i) => ({ ...m, order: i + 1 }))
                              );
                              setSelectedModuleIdx((prev) => Math.max(0, prev - 1));
                            }}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-red-600 hover:underline cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" /> Remove Module
                          </button>
                        )}
                      </div>
                      {editingContent ? (
                        <input
                          type="text"
                          value={activeModule.title}
                          onChange={(e) =>
                            setDraftModules((prev) =>
                              prev.map((m, mi) =>
                                mi === selectedModuleIdx ? { ...m, title: e.target.value } : m
                              )
                            )
                          }
                          placeholder="Module title..."
                          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 font-display text-sm font-semibold focus:outline-none focus:border-teal-500"
                        />
                      ) : (
                        <h3 className="font-display text-base font-semibold">
                          {activeModule.title}
                        </h3>
                      )}
                      {editingContent ? (
                        <textarea
                          rows={2}
                          value={activeModule.description}
                          onChange={(e) =>
                            setDraftModules((prev) =>
                              prev.map((m, mi) =>
                                mi === selectedModuleIdx
                                  ? { ...m, description: e.target.value }
                                  : m
                              )
                            )
                          }
                          placeholder="Module description..."
                          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2.5 text-xs focus:outline-none focus:border-teal-500"
                        />
                      ) : (
                        <p className="text-slate-600 dark:text-slate-300">
                          {activeModule.description || 'No module description provided.'}
                        </p>
                      )}
                    </div>

                    {activeModule.topics.map((topic, tIdx) => {
                      const safeTopicVideo = getSafeUrl(topic.videoUrl || '');
                      return (
                        <div
                          key={topic.topicId}
                          className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                            <div className="flex-1 min-w-[200px]">
                              <div className="text-[11px] font-mono text-teal-700 dark:text-teal-400">
                                Topic {topic.order} · {topic.topicId}
                                {!editingContent && topic.duration ? ` · ${topic.duration}` : ''}
                              </div>
                              {editingContent ? (
                                <input
                                  type="text"
                                  value={topic.title}
                                  onChange={(e) =>
                                    updateDraftTopic(selectedModuleIdx, tIdx, (t) => ({
                                      ...t,
                                      title: e.target.value,
                                    }))
                                  }
                                  placeholder="Topic title..."
                                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 font-semibold text-sm text-slate-900 dark:text-slate-100"
                                />
                              ) : (
                                <h4 className="font-semibold text-sm text-slate-900 dark:text-slate-100">
                                  {topic.title}
                                </h4>
                              )}
                            </div>
                            {editingContent && (
                              <div className="flex items-center gap-2">
                                <input
                                  type="text"
                                  value={topic.duration}
                                  onChange={(e) =>
                                    updateDraftTopic(selectedModuleIdx, tIdx, (t) => ({
                                      ...t,
                                      duration: e.target.value,
                                    }))
                                  }
                                  placeholder="Duration (e.g. 25 mins)"
                                  className="w-36 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-[11px]"
                                />
                                <button
                                  type="button"
                                  title="Remove topic"
                                  onClick={() =>
                                    setDraftModules((prev) =>
                                      prev.map((m, mi) =>
                                        mi !== selectedModuleIdx
                                          ? m
                                          : {
                                              ...m,
                                              topics: m.topics
                                                .filter((_, ti) => ti !== tIdx)
                                                .map((tp, idx) => ({ ...tp, order: idx + 1 })),
                                            }
                                      )
                                    )
                                  }
                                  className="p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 rounded cursor-pointer"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            )}
                          </div>

                          {/* Topic Summary / Description */}
                          {editingContent ? (
                            <div className="space-y-2">
                              <label className="block text-[11px] font-medium text-slate-500">
                                Topic Description / Summary
                              </label>
                              <textarea
                                rows={2}
                                value={topic.summary}
                                onChange={(e) =>
                                  updateDraftTopic(selectedModuleIdx, tIdx, (t) => ({
                                    ...t,
                                    summary: e.target.value,
                                  }))
                                }
                                placeholder="Topic learning summary..."
                                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2.5"
                              />

                              <label className="block text-[11px] font-medium text-slate-500">
                                Topic Video URL (YouTube, optional)
                              </label>
                              <input
                                type="url"
                                value={topic.videoUrl || ''}
                                onChange={(e) =>
                                  updateDraftTopic(selectedModuleIdx, tIdx, (t) => ({
                                    ...t,
                                    videoUrl: e.target.value,
                                  }))
                                }
                                placeholder="https://youtu.be/..."
                                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5"
                              />
                            </div>
                          ) : (
                            <div className="space-y-2">
                              {topic.summary && (
                                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                                  {topic.summary}
                                </p>
                              )}
                              {safeTopicVideo && (
                                <a
                                  href={safeTopicVideo}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 text-teal-700 dark:text-teal-400 font-medium hover:underline"
                                >
                                  <PlayCircle className="h-3.5 w-3.5" />
                                  <span>Topic Video Link</span>
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                              )}
                            </div>
                          )}

                          {/* Study Notes */}
                          <div className="space-y-2">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300">
                                <FileText className="h-3.5 w-3.5 text-teal-600" />
                                <span>Study Notes ({topic.studyNotes.length})</span>
                              </div>
                              {editingContent && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateDraftTopic(selectedModuleIdx, tIdx, (t) => ({
                                      ...t,
                                      studyNotes: [
                                        ...t.studyNotes,
                                        {
                                          noteId: `NOTE-${Date.now()}`,
                                          title: `Note ${t.studyNotes.length + 1}`,
                                          content: 'Enter study note content...',
                                        },
                                      ],
                                    }))
                                  }
                                  className="inline-flex items-center gap-1 text-[11px] font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                                >
                                  <Plus className="h-3 w-3" /> Add Note
                                </button>
                              )}
                            </div>

                            {topic.studyNotes.map((note, nIdx) => (
                              <div
                                key={note.noteId || nIdx}
                                className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/50 p-3 space-y-1.5"
                              >
                                {editingContent ? (
                                  <>
                                    <div className="flex items-center gap-2">
                                      <input
                                        type="text"
                                        value={note.title}
                                        onChange={(e) =>
                                          updateDraftTopic(selectedModuleIdx, tIdx, (t) => ({
                                            ...t,
                                            studyNotes: t.studyNotes.map((sn, si) =>
                                              si === nIdx ? { ...sn, title: e.target.value } : sn
                                            ),
                                          }))
                                        }
                                        className="flex-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 font-medium"
                                      />
                                      <button
                                        type="button"
                                        onClick={() =>
                                          updateDraftTopic(selectedModuleIdx, tIdx, (t) => ({
                                            ...t,
                                            studyNotes: t.studyNotes.filter((_, si) => si !== nIdx),
                                          }))
                                        }
                                        className="text-red-600 hover:text-red-700 p-1 cursor-pointer"
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                      </button>
                                    </div>
                                    <textarea
                                      rows={2}
                                      value={note.content}
                                      onChange={(e) =>
                                        updateDraftTopic(selectedModuleIdx, tIdx, (t) => ({
                                          ...t,
                                          studyNotes: t.studyNotes.map((sn, si) =>
                                            si === nIdx ? { ...sn, content: e.target.value } : sn
                                          ),
                                        }))
                                      }
                                      className="w-full rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2"
                                    />
                                  </>
                                ) : (
                                  <>
                                    <div className="font-semibold text-slate-900 dark:text-slate-100">
                                      {note.title}
                                    </div>
                                    <p className="text-slate-600 dark:text-slate-300 whitespace-pre-wrap">
                                      {note.content}
                                    </p>
                                  </>
                                )}
                              </div>
                            ))}
                          </div>

                          {/* Key Concepts */}
                          {(topic.keyConcepts.length > 0 || editingContent) && (
                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300">
                                  <Lightbulb className="h-3.5 w-3.5 text-amber-500" />
                                  <span>Key Concepts ({topic.keyConcepts.length})</span>
                                </div>
                                {editingContent && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateDraftTopic(selectedModuleIdx, tIdx, (t) => ({
                                        ...t,
                                        keyConcepts: [
                                          ...t.keyConcepts,
                                          {
                                            conceptId: `CON-${Date.now()}`,
                                            title: '',
                                            content: 'Key takeaway...',
                                          },
                                        ],
                                      }))
                                    }
                                    className="inline-flex items-center gap-1 text-[11px] font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                                  >
                                    <Plus className="h-3 w-3" /> Add Concept
                                  </button>
                                )}
                              </div>
                              <ul className="space-y-1.5">
                                {topic.keyConcepts.map((kc, kIdx) => (
                                  <li
                                    key={kc.conceptId || kIdx}
                                    className="rounded-lg border border-slate-200/70 dark:border-slate-800 px-3 py-2 text-slate-700 dark:text-slate-300"
                                  >
                                    {editingContent ? (
                                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                                        <input
                                          type="text"
                                          value={kc.title}
                                          onChange={(e) =>
                                            updateDraftTopic(selectedModuleIdx, tIdx, (t) => ({
                                              ...t,
                                              keyConcepts: t.keyConcepts.map((item, ki) =>
                                                ki === kIdx ? { ...item, title: e.target.value } : item
                                              ),
                                            }))
                                          }
                                          placeholder="Label (optional)"
                                          className="sm:col-span-4 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1"
                                        />
                                        <input
                                          type="text"
                                          value={kc.content}
                                          onChange={(e) =>
                                            updateDraftTopic(selectedModuleIdx, tIdx, (t) => ({
                                              ...t,
                                              keyConcepts: t.keyConcepts.map((item, ki) =>
                                                ki === kIdx ? { ...item, content: e.target.value } : item
                                              ),
                                            }))
                                          }
                                          placeholder="Concept explanation..."
                                          className="sm:col-span-7 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1"
                                        />
                                        <button
                                          type="button"
                                          onClick={() =>
                                            updateDraftTopic(selectedModuleIdx, tIdx, (t) => ({
                                              ...t,
                                              keyConcepts: t.keyConcepts.filter((_, ki) => ki !== kIdx),
                                            }))
                                          }
                                          className="sm:col-span-1 text-red-600 hover:text-red-700 flex justify-center cursor-pointer"
                                        >
                                          <Trash2 className="h-3.5 w-3.5" />
                                        </button>
                                      </div>
                                    ) : (
                                      <>
                                        {kc.title && (
                                          <span className="font-semibold text-slate-900 dark:text-slate-100">
                                            {kc.title}:{' '}
                                          </span>
                                        )}
                                        {kc.content}
                                      </>
                                    )}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {/* Practical Example */}
                          {(editingContent ||
                            (topic.practicalExample &&
                              (topic.practicalExample.label || topic.practicalExample.content))) && (
                            <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3 space-y-1.5">
                              <div className="flex items-center gap-1.5 font-semibold text-indigo-700 dark:text-indigo-400">
                                <Code2 className="h-3.5 w-3.5" />
                                <span>{topic.practicalExample?.label || 'Practical Example'}</span>
                              </div>
                              {editingContent ? (
                                <div className="space-y-1.5">
                                  <input
                                    type="text"
                                    value={topic.practicalExample?.label || ''}
                                    onChange={(e) =>
                                      updateDraftTopic(selectedModuleIdx, tIdx, (t) => ({
                                        ...t,
                                        practicalExample: {
                                          label: e.target.value,
                                          content: t.practicalExample?.content || '',
                                        },
                                      }))
                                    }
                                    placeholder="Example heading (optional)"
                                    className="w-full rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1"
                                  />
                                  <textarea
                                    rows={2}
                                    value={topic.practicalExample?.content || ''}
                                    onChange={(e) =>
                                      updateDraftTopic(selectedModuleIdx, tIdx, (t) => ({
                                        ...t,
                                        practicalExample: {
                                          label: t.practicalExample?.label || 'Practical Example',
                                          content: e.target.value,
                                        },
                                      }))
                                    }
                                    placeholder="Code snippet or applied example..."
                                    className="w-full rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 font-mono text-[11px]"
                                  />
                                </div>
                              ) : (
                                <p className="text-slate-700 dark:text-slate-300 whitespace-pre-wrap font-mono text-[11px]">
                                  {topic.practicalExample?.content}
                                </p>
                              )}
                            </div>
                          )}

                          {/* PDF, Document & External Link Resources */}
                          <div className="space-y-2 pt-1 border-t border-slate-100 dark:border-slate-800">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300">
                                <ExternalLink className="h-3.5 w-3.5 text-sky-600" />
                                <span>
                                  PDF, Document &amp; External Links ({(topic.resources || []).length})
                                </span>
                              </div>
                              {editingContent && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateDraftTopic(selectedModuleIdx, tIdx, (t) => ({
                                      ...t,
                                      resources: [
                                        ...(t.resources || []),
                                        {
                                          resourceId: `RES-${Date.now()}`,
                                          title: 'Reference Resource',
                                          type: 'Link',
                                          url: 'https://',
                                        },
                                      ],
                                    }))
                                  }
                                  className="inline-flex items-center gap-1 text-[11px] font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                                >
                                  <Plus className="h-3 w-3" /> Add Resource Link
                                </button>
                              )}
                            </div>

                            {(topic.resources || []).map((resItem, rIdx) => {
                              const safeHref = getSafeUrl(resItem.url);
                              return editingContent ? (
                                <div
                                  key={resItem.resourceId || rIdx}
                                  className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center rounded-lg border border-slate-200 dark:border-slate-800 p-2"
                                >
                                  <select
                                    value={resItem.type}
                                    onChange={(e) =>
                                      updateDraftTopic(selectedModuleIdx, tIdx, (t) => ({
                                        ...t,
                                        resources: (t.resources || []).map((r, ri) =>
                                          ri === rIdx
                                            ? {
                                                ...r,
                                                type: e.target.value as TopicResourceItem['type'],
                                              }
                                            : r
                                        ),
                                      }))
                                    }
                                    className="sm:col-span-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1"
                                  >
                                    <option value="PDF">PDF</option>
                                    <option value="Document">Document</option>
                                    <option value="Link">Link</option>
                                  </select>
                                  <input
                                    type="text"
                                    value={resItem.title}
                                    onChange={(e) =>
                                      updateDraftTopic(selectedModuleIdx, tIdx, (t) => ({
                                        ...t,
                                        resources: (t.resources || []).map((r, ri) =>
                                          ri === rIdx ? { ...r, title: e.target.value } : r
                                        ),
                                      }))
                                    }
                                    placeholder="Resource title"
                                    className="sm:col-span-4 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1"
                                  />
                                  <input
                                    type="url"
                                    value={resItem.url}
                                    onChange={(e) =>
                                      updateDraftTopic(selectedModuleIdx, tIdx, (t) => ({
                                        ...t,
                                        resources: (t.resources || []).map((r, ri) =>
                                          ri === rIdx ? { ...r, url: e.target.value } : r
                                        ),
                                      }))
                                    }
                                    placeholder="https://..."
                                    className="sm:col-span-5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateDraftTopic(selectedModuleIdx, tIdx, (t) => ({
                                        ...t,
                                        resources: (t.resources || []).filter((_, ri) => ri !== rIdx),
                                      }))
                                    }
                                    className="sm:col-span-1 text-red-600 hover:text-red-700 flex justify-center cursor-pointer"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              ) : safeHref ? (
                                <div
                                  key={resItem.resourceId || rIdx}
                                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/70 dark:border-slate-800 px-3 py-2"
                                >
                                  <div>
                                    <span className="font-mono text-[11px] text-slate-500 mr-2">
                                      [{resItem.type}]
                                    </span>
                                    <span className="font-medium text-slate-800 dark:text-slate-200">
                                      {resItem.title}
                                    </span>
                                  </div>
                                  <a
                                    href={safeHref}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-teal-700 dark:text-teal-400 font-medium hover:underline whitespace-nowrap"
                                  >
                                    <span>Open</span>
                                    <ExternalLink className="h-3 w-3" />
                                  </a>
                                </div>
                              ) : null;
                            })}
                          </div>
                        </div>
                      );
                    })}

                    {editingContent && (
                      <button
                        type="button"
                        onClick={() =>
                          setDraftModules((prev) =>
                            prev.map((m, mi) => {
                              if (mi !== selectedModuleIdx) return m;
                              const nextOrder = m.topics.length + 1;
                              return {
                                ...m,
                                topics: [
                                  ...m.topics,
                                  {
                                    topicId: `TOP-${Date.now().toString().slice(-4)}-${nextOrder}`,
                                    title: `Topic ${nextOrder}`,
                                    duration: '20 mins',
                                    summary: '',
                                    order: nextOrder,
                                    studyNotes: [],
                                    keyConcepts: [],
                                    practicalExamples: [],
                                    resources: [],
                                  },
                                ],
                              };
                            })
                          )
                        }
                        className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-teal-400 dark:border-teal-700 py-3 font-medium text-teal-700 dark:text-teal-300 hover:bg-teal-50/40 dark:hover:bg-teal-950/20 cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" /> Add Topic to {activeModule.title}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })()}

      {/* TAB 3: Enrolled Students & Progress */}
      {activeTab === 'students' && (
        <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                placeholder="Search enrolled students by name, ID, or email..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-9 pr-3 py-1.5 focus:outline-none focus:border-teal-500"
              />
            </div>
            <div className="text-[11px] text-slate-500">
              Click any student row to view full topic progress & quiz attempts
            </div>
          </div>

          {filteredStudents.length === 0 ? (
            <div className="py-10 text-center text-slate-500">
              No enrolled students match your filter in this course.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                    <th className="py-2.5 pr-3 font-medium">Student</th>
                    <th className="py-2.5 pr-3 font-medium">Enrolled</th>
                    <th className="py-2.5 pr-3 font-medium">Progress</th>
                    <th className="py-2.5 pr-3 font-medium">Quiz Performance</th>
                    <th className="py-2.5 font-medium">Certificate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filteredStudents.map((st) => (
                    <tr
                      key={st.enrollmentId}
                      onClick={() => setSelectedStudentId(st.studentObjectId)}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer transition-colors"
                    >
                      <td className="py-3 pr-3">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          {st.fullName}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          <span className="font-mono">{st.studentId}</span> · {st.email} ·{' '}
                          {st.learningMode}
                        </div>
                      </td>
                      <td className="py-3 pr-3 text-slate-600 dark:text-slate-300 tabular-nums">
                        {formatDate(st.enrolledAt)}
                      </td>
                      <td className="py-3 pr-3">
                        <div className="font-semibold tabular-nums">
                          {st.progressPercentage}% ({st.completionStatus})
                        </div>
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          {st.completedTopicsCount}/{st.totalTopics} topics
                        </div>
                      </td>
                      <td className="py-3 pr-3">
                        {st.quizStatus.attempted ? (
                          <div>
                            <span
                              className={`font-semibold tabular-nums ${
                                st.quizStatus.passed
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-amber-600 dark:text-amber-400'
                              }`}
                            >
                              {st.quizStatus.passed ? 'Passed' : 'Attempted'} (
                              {st.quizStatus.bestScore}/{st.quizStatus.total})
                            </span>
                            <div className="text-[11px] text-slate-500 tabular-nums">
                              {st.quizStatus.attempts} attempt(s)
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-400">Not attempted</span>
                        )}
                      </td>
                      <td className="py-3">
                        {st.certificate ? (
                          <div>
                            <div className="font-mono font-semibold text-teal-700 dark:text-teal-400">
                              {st.certificate.certificateId}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {formatDate(st.certificate.issuedAt)}
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-400">Not issued</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: Course Student Doubts */}
      {activeTab === 'doubts' && (
        <div className="space-y-3.5">
          {course.doubts.length === 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-10 text-center text-xs text-slate-500">
              No student doubts submitted for this course yet.
            </div>
          ) : (
            course.doubts.map((doubt) => (
              <StaffDoubtCard
                key={doubt._id}
                doubt={doubt}
                busy={busyDoubtId === doubt._id}
                showCourseHeader={false}
                onReply={handleDoubtReply}
                onStatusChange={handleDoubtStatus}
              />
            ))
          )}
        </div>
      )}

      {/* TAB 5: Course Feedback (Read-Only) */}
      {activeTab === 'feedback' && (
        <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 text-xs">
          {course.reviews.length === 0 ? (
            <div className="py-10 text-center text-slate-500">
              No approved student feedback for this course yet.
            </div>
          ) : (
            course.reviews.map((rev) => (
              <div
                key={rev._id}
                className="rounded-lg border border-slate-200/80 dark:border-slate-800 p-4 space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <div className="font-semibold text-sm">{rev.headline}</div>
                  <div className="inline-flex items-center gap-1 text-amber-500 font-semibold tabular-nums">
                    <Star className="h-3.5 w-3.5 fill-amber-400" />
                    <span>{rev.rating}/5</span>
                  </div>
                </div>
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                  {rev.comment}
                </p>
                <div className="text-[11px] text-slate-500">
                  {rev.studentName} · {formatDate(rev.createdAt)}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      <StaffStudentDetailModal
        studentId={selectedStudentId}
        onClose={() => setSelectedStudentId(null)}
      />
    </div>
  );
}
