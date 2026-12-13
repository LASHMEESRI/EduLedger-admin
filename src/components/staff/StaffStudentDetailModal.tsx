import { Award, BookOpen, CalendarCheck, CheckCircle2, MessageSquare } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Modal } from '../ui/Modal';
import { staffApiRequest } from '../../context/StaffAuthContext';
import type { StaffDoubtRecord } from '../../types/staffPortal';
import { formatDate } from '../../utils/formatters';

interface StudentDetailResponse {
  student: {
    _id: string;
    studentId: string;
    fullName: string;
    email: string;
    phone: string;
    learningMode: string;
    registrationDate: string;
  };
  enrollments: Array<{
    enrollmentId: string;
    course: {
      _id: string;
      courseId: string;
      courseName: string;
      category: string;
      track: string;
    };
    enrolledAt: string;
    progressPercentage: number;
    completedTopicsCount: number;
    totalTopics: number;
    completionStatus: string;
    completionDate: string | null;
    quizAttempts: Array<{
      attemptNumber: number;
      score: number;
      total: number;
      passed: boolean;
      submittedAt: string;
    }>;
    certificate: {
      certificateId: string;
      issuedAt: string;
      score: number;
      total: number;
    } | null;
    attendanceSummary: {
      present: number;
      totalRecorded: number;
    };
  }>;
  doubts: StaffDoubtRecord[];
}

export function StaffStudentDetailModal({
  studentId,
  onClose,
}: {
  studentId: string | null;
  onClose: () => void;
}) {
  const [data, setData] = useState<StudentDetailResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!studentId) {
      setData(null);
      setError(null);
      return;
    }
    let active = true;
    setLoading(true);
    setError(null);
    staffApiRequest<{ success: boolean; data: StudentDetailResponse }>(
      `/api/staff-portal/students/${encodeURIComponent(studentId)}`
    )
      .then((res) => {
        if (active) setData(res.data);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load student details.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [studentId]);

  return (
    <Modal
      open={Boolean(studentId)}
      onClose={onClose}
      title={data ? `${data.student.fullName} — Progress Profile` : 'Student Progress Profile'}
      maxWidthClass="max-w-3xl"
    >
      {loading ? (
        <div className="py-10 text-center text-xs text-slate-500">
          Loading student progress across your assigned courses...
        </div>
      ) : error ? (
        <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 p-4 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      ) : data ? (
        <div className="space-y-5 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4">
            <div>
              <div className="text-[11px] text-slate-500">Student ID</div>
              <div className="font-mono font-semibold text-teal-700 dark:text-teal-400">
                {data.student.studentId}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Email</div>
              <div className="font-medium truncate">{data.student.email}</div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Learning Mode</div>
              <div className="font-medium">
                {data.student.learningMode} · Joined {formatDate(data.student.registrationDate)}
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-200">
              <BookOpen className="h-4 w-4 text-teal-600" />
              <span>Assigned Course Enrollments ({data.enrollments.length})</span>
            </div>

            {data.enrollments.map((enr) => (
              <div
                key={enr.enrollmentId}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="font-mono text-[11px] text-teal-700 dark:text-teal-400">
                      {enr.course.courseId} · {enr.course.category} · {enr.course.track}
                    </div>
                    <div className="font-semibold text-sm text-slate-900 dark:text-slate-100">
                      {enr.course.courseName}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Enrolled {formatDate(enr.enrolledAt)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-base font-bold tabular-nums text-teal-700 dark:text-teal-400">
                      {enr.progressPercentage}%
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {enr.completedTopicsCount}/{enr.totalTopics} topics · {enr.completionStatus}
                    </div>
                  </div>
                </div>

                <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-teal-600 transition-all"
                    style={{ width: `${Math.min(100, Math.max(0, enr.progressPercentage))}%` }}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                  <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 p-2.5">
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                      <CalendarCheck className="h-3.5 w-3.5 text-teal-600" />
                      <span>Course Attendance</span>
                    </div>
                    <div className="mt-1 font-semibold tabular-nums">
                      {enr.attendanceSummary.present} / {enr.attendanceSummary.totalRecorded} days Present
                    </div>
                  </div>

                  <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 p-2.5">
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                      <CheckCircle2 className="h-3.5 w-3.5 text-indigo-600" />
                      <span>Quiz Attempts</span>
                    </div>
                    {enr.quizAttempts.length > 0 ? (
                      <div className="mt-1 font-semibold tabular-nums">
                        Best:{' '}
                        {Math.max(...enr.quizAttempts.map((q) => q.score))}/
                        {enr.quizAttempts[0].total} ({enr.quizAttempts.length} attempt
                        {enr.quizAttempts.length > 1 ? 's' : ''})
                      </div>
                    ) : (
                      <div className="mt-1 text-slate-400">Not attempted yet</div>
                    )}
                  </div>

                  <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 p-2.5">
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                      <Award className="h-3.5 w-3.5 text-emerald-600" />
                      <span>Certificate</span>
                    </div>
                    {enr.certificate ? (
                      <div className="mt-1 font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                        {enr.certificate.certificateId}
                      </div>
                    ) : (
                      <div className="mt-1 text-slate-400">Not issued</div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-200">
              <MessageSquare className="h-4 w-4 text-amber-600" />
              <span>Course Doubts ({data.doubts.length})</span>
            </div>
            {data.doubts.length === 0 ? (
              <div className="text-slate-500 py-2">
                No doubts submitted by this student in your courses.
              </div>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {data.doubts.map((d) => (
                  <div
                    key={d._id}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-mono text-teal-700 dark:text-teal-400">
                        {d.doubtId} · {d.course?.courseName}
                      </span>
                      <span className="font-semibold">{d.status}</span>
                    </div>
                    <div className="text-slate-800 dark:text-slate-200">{d.question}</div>
                    <div className="text-[11px] text-slate-500">
                      {formatDate(d.createdAt)} · {d.replies.length} repl
                      {d.replies.length === 1 ? 'y' : 'ies'}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </Modal>
  );
}
