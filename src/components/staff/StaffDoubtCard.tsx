import { CheckCircle2, Paperclip, RotateCcw, Send } from 'lucide-react';
import { useState } from 'react';
import type { DoubtWorkflowStatus, StaffDoubtRecord } from '../../types/staffPortal';
import { formatDateTime } from '../../utils/formatters';

function getSafeHref(url: string): string | null {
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

function statusTextClass(status: DoubtWorkflowStatus): string {
  switch (status) {
    case 'Resolved':
      return 'text-emerald-700 dark:text-emerald-400';
    case 'Answered':
      return 'text-indigo-700 dark:text-indigo-400';
    case 'In Progress':
      return 'text-sky-700 dark:text-sky-400';
    case 'Pending':
    default:
      return 'text-amber-700 dark:text-amber-400';
  }
}

export function StaffDoubtCard({
  doubt,
  busy,
  showCourseHeader = true,
  onReply,
  onStatusChange,
}: {
  doubt: StaffDoubtRecord;
  busy: boolean;
  showCourseHeader?: boolean;
  onReply: (doubtId: string, message: string, nextStatus?: DoubtWorkflowStatus) => Promise<void>;
  onStatusChange: (doubtId: string, status: DoubtWorkflowStatus) => Promise<void>;
}) {
  const [draft, setDraft] = useState('');
  const [expandedHistory, setExpandedHistory] = useState(true);

  const safeAttachment = getSafeHref(doubt.attachmentUrl);

  const handleSend = async (nextStatus?: DoubtWorkflowStatus) => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    await onReply(doubt._id, trimmed, nextStatus);
    setDraft('');
  };

  return (
    <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3.5 text-xs">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <span className="font-mono font-semibold text-teal-700 dark:text-teal-400">
              {doubt.doubtId}
            </span>
            {showCourseHeader && doubt.course && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {doubt.course.courseId} — {doubt.course.courseName}
                </span>
              </>
            )}
            {doubt.moduleTitle && (
              <>
                <span aria-hidden="true">·</span>
                <span>Module: {doubt.moduleTitle}</span>
              </>
            )}
            {(doubt.topicTitle || doubt.topicId) && (
              <>
                <span aria-hidden="true">·</span>
                <span>Topic: {doubt.topicTitle || doubt.topicId}</span>
              </>
            )}
          </div>

          <div className="font-semibold text-sm text-slate-900 dark:text-slate-100">
            {doubt.subject || 'Course Question'}
          </div>

          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            <span>{doubt.student?.fullName || 'Student'}</span>
            {doubt.student?.studentId && (
              <>
                {' '}
                <span className="font-mono">({doubt.student.studentId})</span>
              </>
            )}
            {doubt.student?.email && <span> · {doubt.student.email}</span>}
            <span> · Submitted {formatDateTime(doubt.createdAt)}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span className={`text-[11px] font-semibold ${statusTextClass(doubt.status)}`}>
            {doubt.status}
          </span>

          <select
            aria-label={`Change status for ${doubt.doubtId}`}
            disabled={busy}
            value={doubt.status}
            onChange={(e) => onStatusChange(doubt._id, e.target.value as DoubtWorkflowStatus)}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-[11px] font-medium cursor-pointer focus:outline-none focus:border-teal-500"
          >
            <option value="Pending">Pending</option>
            <option value="In Progress">In Progress</option>
            <option value="Answered">Answered</option>
            <option value="Resolved">Resolved</option>
          </select>

          {doubt.status !== 'Resolved' ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => onStatusChange(doubt._id, 'Resolved')}
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 dark:border-emerald-800 px-2.5 py-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 whitespace-nowrap cursor-pointer"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Resolve</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => onStatusChange(doubt._id, 'Pending')}
              className="inline-flex items-center gap-1 rounded-lg border border-amber-300 dark:border-amber-800 px-2.5 py-1.5 text-[11px] font-medium text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30 whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reopen</span>
            </button>
          )}
        </div>
      </div>

      <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3.5 text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
        {doubt.question}
      </div>

      {safeAttachment && (
        <div className="flex items-center gap-2 text-[11px]">
          <Paperclip className="h-3.5 w-3.5 text-teal-600 shrink-0" />
          <a
            href={safeAttachment}
            target="_blank"
            rel="noopener noreferrer"
            className="text-teal-700 dark:text-teal-400 hover:underline font-medium"
          >
            {doubt.attachmentName || 'View attached file / screenshot'}
          </a>
        </div>
      )}

      {doubt.replies.length > 0 && (
        <div className="pt-1 space-y-2">
          <button
            type="button"
            onClick={() => setExpandedHistory((v) => !v)}
            className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 cursor-pointer"
          >
            {expandedHistory
              ? `Hide conversation history (${doubt.replies.length})`
              : `Show conversation history (${doubt.replies.length})`}
          </button>

          {expandedHistory && (
            <div className="space-y-2 rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 p-3 divide-y divide-slate-200/70 dark:divide-slate-800">
              {doubt.replies.map((rep, idx) => (
                <div key={rep._id || idx} className={idx > 0 ? 'pt-2' : ''}>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span
                      className={`font-semibold ${
                        rep.authorType === 'student'
                          ? 'text-slate-800 dark:text-slate-200'
                          : 'text-teal-700 dark:text-teal-400'
                      }`}
                    >
                      {rep.authorName} ({rep.authorType === 'staff' ? 'Instructor' : rep.authorType})
                    </span>
                    <span className="text-slate-400 tabular-nums">
                      {formatDateTime(rep.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1 text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                    {rep.message}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-2 pt-1">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && draft.trim() && !busy) {
              e.preventDefault();
              void handleSend();
            }
          }}
          placeholder="Write a clear explanation or answer for the student..."
          className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs focus:outline-none focus:border-teal-500"
        />
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={busy || !draft.trim()}
            onClick={() => handleSend('Answered')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-2 font-medium text-white hover:bg-teal-700 disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            <Send className="h-3.5 w-3.5" />
            <span>Post Reply</span>
          </button>
          <button
            type="button"
            disabled={busy || !draft.trim()}
            onClick={() => handleSend('Resolved')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-600 px-3 py-2 font-medium text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>Reply & Resolve</span>
          </button>
        </div>
      </div>
    </div>
  );
}
