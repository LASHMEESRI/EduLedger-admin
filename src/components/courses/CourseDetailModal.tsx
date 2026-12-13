import { BookOpen, ChevronDown, ChevronRight, Code2, Edit3, FileText, Lightbulb } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { CourseItem } from '../../types';
import { formatDate, formatINR } from '../../utils/formatters';
import { Modal } from '../ui/Modal';
import { StatusText } from '../ui/StatusBadge';

interface CourseDetailModalProps {
  course: (CourseItem & { enrollments?: any[] }) | null;
  onClose: () => void;
  onEdit: (course: CourseItem) => void;
}

export function CourseDetailModal({ course, onClose, onEdit }: CourseDetailModalProps) {
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>({});
  const [thumbFailed, setThumbFailed] = useState(false);

  useEffect(() => {
    setThumbFailed(false);
    if (course?.modules && course.modules.length > 0) {
      setExpandedModules({ [course.modules[0].moduleId]: true });
    } else {
      setExpandedModules({});
    }
  }, [course]);

  if (!course) return null;

  const modules = course.modules || [];
  const totalTopics = modules.reduce((acc, m) => acc + (m.topics?.length || 0), 0);

  return (
    <Modal
      open={Boolean(course)}
      onClose={onClose}
      title={`${course.courseId} — ${course.courseName}`}
      subtitle={`${course.category} · ${course.track || 'Foundation Skills'} · ${course.difficulty || 'Beginner'} · ${course.status}`}
      maxWidthClass="max-w-4xl"
    >
      <div className="space-y-5 text-xs">
        <div className="flex flex-col sm:flex-row gap-4 items-start">
          {course.thumbnail && !thumbFailed && (
            <div className="h-24 w-40 rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden shrink-0 bg-slate-100 dark:bg-slate-950">
              <img
                src={course.thumbnail}
                alt={course.courseName}
                referrerPolicy="no-referrer"
                onError={() => setThumbFailed(true)}
                className="h-full w-full object-cover"
              />
            </div>
          )}
          <div className="flex-1 space-y-2">
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
              {course.description || 'No description provided.'}
            </p>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <StatusText status={course.status} />
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEdit(course);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>Edit Course &amp; Curriculum</span>
              </button>
            </div>
          </div>
        </div>

        {/* Key Metadata Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-3 border-y border-slate-200 dark:border-slate-800">
          <div>
            <div className="text-slate-500 dark:text-slate-400">Course Fee</div>
            <div className="mt-0.5 font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              {formatINR(course.price)}
            </div>
          </div>
          <div>
            <div className="text-slate-500 dark:text-slate-400">Instructor</div>
            <div className="mt-0.5 font-semibold text-slate-900 dark:text-slate-100">
              {course.instructorName || course.trainer?.fullName || 'Unassigned'}
            </div>
            {(course.instructorRole || course.trainer?.handlingSubject) && (
              <div className="text-[11px] text-slate-500">
                {course.instructorRole || course.trainer?.handlingSubject}
              </div>
            )}
          </div>
          <div>
            <div className="text-slate-500 dark:text-slate-400">Duration &amp; Difficulty</div>
            <div className="mt-0.5 font-medium text-slate-900 dark:text-slate-100">
              {course.duration || 'Flexible'} · {course.difficulty || 'Beginner'}
            </div>
          </div>
          <div>
            <div className="text-slate-500 dark:text-slate-400">Batch Window</div>
            <div className="mt-0.5 font-mono text-[11px] text-slate-900 dark:text-slate-100">
              {formatDate(course.startDate)} – {formatDate(course.endDate)}
            </div>
          </div>
        </div>

        {/* Curriculum Modules & Topics */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center gap-1.5">
              <BookOpen className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
              <span>
                Curriculum Syllabus ({modules.length} Modules · {totalTopics} Topics)
              </span>
            </h4>
          </div>

          {modules.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 dark:border-slate-800 py-5 text-center text-slate-500 dark:text-slate-400">
              No curriculum modules have been added to this course yet.
            </div>
          ) : (
            <div className="space-y-2.5">
              {modules.map((mod, mIdx) => {
                const open = Boolean(expandedModules[mod.moduleId]);
                return (
                  <div
                    key={mod.moduleId}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedModules((prev) => ({
                          ...prev,
                          [mod.moduleId]: !open,
                        }))
                      }
                      className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-950/70 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-slate-100/70 dark:hover:bg-slate-800/50 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                          <span className="font-mono text-indigo-600 dark:text-indigo-400 mr-2">
                            {mIdx + 1}.
                          </span>
                          {mod.title}
                        </div>
                        {mod.description && (
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {mod.description}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0 text-[11px] text-slate-500">
                        <span className="tabular-nums">{mod.topics?.length || 0} topics</span>
                        {open ? (
                          <ChevronDown className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5" />
                        )}
                      </div>
                    </button>

                    {open && (
                      <div className="divide-y divide-slate-200 dark:divide-slate-800 bg-white dark:bg-slate-900">
                        {!mod.topics || mod.topics.length === 0 ? (
                          <div className="px-4 py-3 text-slate-400">
                            No topics inside this module.
                          </div>
                        ) : (
                          mod.topics.map((topic, tIdx) => (
                            <div key={topic.topicId} className="p-3.5 space-y-2.5">
                              <div className="flex items-baseline justify-between gap-2">
                                <div className="font-medium text-slate-900 dark:text-slate-100">
                                  <span className="font-mono text-slate-400 mr-2">
                                    {mIdx + 1}.{tIdx + 1}
                                  </span>
                                  {topic.title}
                                </div>
                                {topic.duration && (
                                  <span className="font-mono text-[11px] text-slate-500 shrink-0">
                                    {topic.duration}
                                  </span>
                                )}
                              </div>

                              {topic.summary && (
                                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                                  {topic.summary}
                                </p>
                              )}

                              {topic.studyNotes?.length > 0 && (
                                <div className="space-y-1.5 pt-1">
                                  <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                                    <FileText className="h-3 w-3" />
                                    <span>Study Notes ({topic.studyNotes.length})</span>
                                  </div>
                                  <div className="space-y-1.5 pl-4">
                                    {topic.studyNotes.map((n) => (
                                      <div key={n.noteId}>
                                        <div className="font-medium text-slate-800 dark:text-slate-200">
                                          {n.title}
                                        </div>
                                        <div className="text-slate-600 dark:text-slate-400 whitespace-pre-wrap">
                                          {n.content}
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {topic.keyConcepts?.length > 0 && (
                                <div className="space-y-1 pt-1">
                                  <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                                    <Lightbulb className="h-3 w-3" />
                                    <span>Key Concepts ({topic.keyConcepts.length})</span>
                                  </div>
                                  <ul className="space-y-1 pl-4 list-disc text-slate-600 dark:text-slate-300">
                                    {topic.keyConcepts.map((kc) => (
                                      <li key={kc.conceptId}>
                                        {kc.title && (
                                          <strong className="text-slate-800 dark:text-slate-100 mr-1">
                                            {kc.title}:
                                          </strong>
                                        )}
                                        <span>{kc.content}</span>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}

                              {topic.practicalExamples?.length > 0 && (
                                <div className="space-y-1.5 pt-1">
                                  <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                                    <Code2 className="h-3 w-3" />
                                    <span>Practical Examples ({topic.practicalExamples.length})</span>
                                  </div>
                                  <div className="space-y-1.5 pl-4">
                                    {topic.practicalExamples.map((ex) => (
                                      <div
                                        key={ex.exampleId}
                                        className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-2.5"
                                      >
                                        <div className="font-medium text-slate-800 dark:text-slate-200 mb-1">
                                          {ex.title}
                                        </div>
                                        <div className="font-mono text-[11px] text-slate-600 dark:text-slate-400 whitespace-pre-wrap">
                                          {ex.content}
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Enrolled Students */}
        <div>
          <h4 className="font-semibold text-slate-900 dark:text-slate-100 mb-2">
            Enrolled Students ({course.enrollments?.length || 0})
          </h4>
          {!course.enrollments || course.enrollments.length === 0 ? (
            <p className="py-4 text-center text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
              No students enrolled in this course yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
              {course.enrollments.map((e: any) => (
                <div key={e._id} className="px-3 py-2 flex items-center justify-between gap-2">
                  <div>
                    <span className="font-medium text-slate-900 dark:text-slate-100">
                      {e.student?.fullName}
                    </span>
                    <span className="ml-2 font-mono text-slate-500">{e.student?.studentId}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="tabular-nums text-slate-600 dark:text-slate-400">
                      {e.progressPercentage}%
                    </span>
                    <StatusText status={e.completionStatus} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
