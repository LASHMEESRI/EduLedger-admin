import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookOpen,
  Check,
  CheckCircle2,
  Code2,
  FileText,
  Globe,
  Image as ImageIcon,
  Layers,
  Lightbulb,
  ListChecks,
  Plus,
  Save,
  Trash2,
  UserCheck,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { apiRequest } from '../../services/api';
import type {
  CourseCategory,
  CourseDifficulty,
  CourseItem,
  CourseModuleItem,
  CourseStatus,
  CourseTopicItem,
  CourseTrack,
  StaffMember,
} from '../../types';
import { formatDateInput, formatINR } from '../../utils/formatters';

interface CourseBuilderProps {
  editingCourse: CourseItem | null;
  staff: StaffMember[];
  onCancel: () => void;
  onSaved: (message: string) => void;
}

type BuilderSection =
  | 'basic'
  | 'instructor'
  | 'details'
  | 'modules'
  | 'topics'
  | 'publishing';

const SECTIONS: Array<{ id: BuilderSection; label: string; step: string; icon: typeof BookOpen }> = [
  { id: 'basic', label: 'Basic Information', step: '01', icon: BookOpen },
  { id: 'instructor', label: 'Instructor Information', step: '02', icon: UserCheck },
  { id: 'details', label: 'Course Details', step: '03', icon: Layers },
  { id: 'modules', label: 'Course Modules', step: '04', icon: ListChecks },
  { id: 'topics', label: 'Topics & Learning Content', step: '05', icon: FileText },
  { id: 'publishing', label: 'Course Publishing', step: '06', icon: Globe },
];

const TRACK_OPTIONS: CourseTrack[] = [
  'Coding Classes',
  'Spoken English',
  'Technology Training',
  'Foundation Skills',
];

const DIFFICULTY_OPTIONS: CourseDifficulty[] = ['Beginner', 'Intermediate', 'Advanced'];

const STATUS_OPTIONS: CourseStatus[] = ['Upcoming', 'Ongoing', 'Completed', 'Archived'];

function makeUid(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
}

export function CourseBuilder({
  editingCourse,
  staff,
  onCancel,
  onSaved,
}: CourseBuilderProps) {
  const isEdit = Boolean(editingCourse);

  const [activeSection, setActiveSection] = useState<BuilderSection>('basic');
  const [loadingFullCourse, setLoadingFullCourse] = useState(false);

  // Basic Info
  const [courseId, setCourseId] = useState(editingCourse?.courseId || '');
  const [courseName, setCourseName] = useState(editingCourse?.courseName || '');
  const [category, setCategory] = useState<CourseCategory>(editingCourse?.category || 'Technical');
  const [track, setTrack] = useState<string>(editingCourse?.track || 'Coding Classes');
  const [description, setDescription] = useState(editingCourse?.description || '');

  // Instructor Info
  const [trainerId, setTrainerId] = useState('');
  const [instructorName, setInstructorName] = useState(editingCourse?.instructorName || '');
  const [instructorRole, setInstructorRole] = useState(editingCourse?.instructorRole || '');

  // Course Details
  const [duration, setDuration] = useState(editingCourse?.duration || '');
  const [difficulty, setDifficulty] = useState<CourseDifficulty>(
    editingCourse?.difficulty || 'Beginner'
  );
  const [price, setPrice] = useState(String(editingCourse?.price ?? 0));
  const [startDate, setStartDate] = useState(formatDateInput(editingCourse?.startDate));
  const [endDate, setEndDate] = useState(formatDateInput(editingCourse?.endDate));
  const [thumbnail, setThumbnail] = useState(editingCourse?.thumbnail || '');
  const [thumbFailed, setThumbFailed] = useState(false);

  // Curriculum: Modules -> Topics -> StudyNotes / KeyConcepts / PracticalExamples
  const [modules, setModules] = useState<CourseModuleItem[]>([]);
  const [selectedModuleIndex, setSelectedModuleIndex] = useState(0);
  const [expandedTopicIds, setExpandedTopicIds] = useState<Record<string, boolean>>({});

  // Publishing
  const [status, setStatus] = useState<CourseStatus>(editingCourse?.status || 'Upcoming');
  const [syncEnrollments, setSyncEnrollments] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setThumbFailed(false);
  }, [thumbnail]);

  useEffect(() => {
    if (!editingCourse) {
      apiRequest<{ success: boolean; data: { courseId: string } }>('/api/courses/next-id')
        .then((res) => setCourseId(res.data.courseId))
        .catch(() => setCourseId(''));
      return;
    }

    let cancelled = false;
    setLoadingFullCourse(true);
    apiRequest<{ success: boolean; data: CourseItem }>(`/api/courses/${editingCourse._id}`)
      .then((res) => {
        if (cancelled) return;
        const c = res.data;
        setCourseId(c.courseId);
        setCourseName(c.courseName);
        setCategory(c.category);
        setTrack(c.track || 'Foundation Skills');
        setDescription(c.description || '');
        const resignedTrainer = Boolean(
          c.trainer && (c.trainer.delete_status === 1 || c.trainer.employmentStatus === 'Resigned')
        );
        setTrainerId(resignedTrainer ? '' : c.trainer?._id || '');
        setInstructorName(c.instructorName || c.trainer?.fullName || '');
        setInstructorRole(c.instructorRole || c.trainer?.handlingSubject || '');
        setDuration(c.duration || '');
        setDifficulty(c.difficulty || 'Beginner');
        setPrice(String(c.price ?? 0));
        setStartDate(formatDateInput(c.startDate));
        setEndDate(formatDateInput(c.endDate));
        setThumbnail(c.thumbnail || '');
        setStatus(c.status || 'Upcoming');

        const loadedModules: CourseModuleItem[] = Array.isArray(c.modules)
          ? c.modules.map((m, mIdx) => ({
              moduleId: m.moduleId || `MOD-${mIdx + 1}`,
              title: m.title,
              description: m.description || '',
              order: m.order || mIdx + 1,
              topics: Array.isArray(m.topics)
                ? m.topics.map((t, tIdx) => ({
                    topicId: t.topicId || `TOP-${mIdx + 1}-${tIdx + 1}`,
                    title: t.title,
                    duration: t.duration || '',
                    summary: t.summary || '',
                    order: t.order || tIdx + 1,
                    studyNotes: Array.isArray(t.studyNotes) ? t.studyNotes : [],
                    keyConcepts: Array.isArray(t.keyConcepts) ? t.keyConcepts : [],
                    practicalExamples: Array.isArray(t.practicalExamples) ? t.practicalExamples : [],
                  }))
                : [],
            }))
          : [];
        setModules(loadedModules);
        setSelectedModuleIndex(0);
        if (loadedModules[0]?.topics[0]) {
          setExpandedTopicIds({ [loadedModules[0].topics[0].topicId]: true });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load full course data.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingFullCourse(false);
      });

    return () => {
      cancelled = true;
    };
  }, [editingCourse]);

  const handleTrainerSelect = (nextTrainerId: string) => {
    setTrainerId(nextTrainerId);
    if (!nextTrainerId) return;
    const found = staff.find((s) => s._id === nextTrainerId);
    if (found) {
      setInstructorName(found.fullName);
      if (!instructorRole.trim()) {
        setInstructorRole(found.handlingSubject || 'Course Instructor');
      }
    }
  };

  // Module Actions
  const addModule = () => {
    const nextOrder = modules.length + 1;
    const newMod: CourseModuleItem = {
      moduleId: `MOD-${nextOrder}-${makeUid('M').slice(-3)}`,
      title: '',
      description: '',
      order: nextOrder,
      topics: [],
    };
    const next = [...modules, newMod];
    setModules(next);
    setSelectedModuleIndex(next.length - 1);
  };

  const updateModule = (idx: number, patch: Partial<CourseModuleItem>) => {
    setModules((prev) => prev.map((m, i) => (i === idx ? { ...m, ...patch } : m)));
  };

  const deleteModule = (idx: number) => {
    setModules((prev) => {
      const filtered = prev.filter((_, i) => i !== idx).map((m, i) => ({ ...m, order: i + 1 }));
      return filtered;
    });
    setSelectedModuleIndex((prevIdx) => Math.max(0, Math.min(prevIdx, modules.length - 2)));
  };

  const moveModule = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= modules.length) return;
    setModules((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return copy.map((m, i) => ({ ...m, order: i + 1 }));
    });
    setSelectedModuleIndex(target);
  };

  // Topic Actions
  const addTopic = (mIdx: number) => {
    const mod = modules[mIdx];
    if (!mod) return;
    const nextOrder = mod.topics.length + 1;
    const topicId = `TOP-${mIdx + 1}-${nextOrder}-${makeUid('T').slice(-3)}`;
    const newTopic: CourseTopicItem = {
      topicId,
      title: '',
      duration: '',
      summary: '',
      order: nextOrder,
      studyNotes: [],
      keyConcepts: [],
      practicalExamples: [],
    };
    updateModule(mIdx, { topics: [...mod.topics, newTopic] });
    setExpandedTopicIds((prev) => ({ ...prev, [topicId]: true }));
  };

  const updateTopic = (mIdx: number, tIdx: number, patch: Partial<CourseTopicItem>) => {
    const mod = modules[mIdx];
    if (!mod) return;
    const nextTopics = mod.topics.map((t, i) => (i === tIdx ? { ...t, ...patch } : t));
    updateModule(mIdx, { topics: nextTopics });
  };

  const deleteTopic = (mIdx: number, tIdx: number) => {
    const mod = modules[mIdx];
    if (!mod) return;
    const nextTopics = mod.topics
      .filter((_, i) => i !== tIdx)
      .map((t, i) => ({ ...t, order: i + 1 }));
    updateModule(mIdx, { topics: nextTopics });
  };

  const moveTopic = (mIdx: number, tIdx: number, dir: -1 | 1) => {
    const mod = modules[mIdx];
    if (!mod) return;
    const target = tIdx + dir;
    if (target < 0 || target >= mod.topics.length) return;
    const copy = [...mod.topics];
    const [item] = copy.splice(tIdx, 1);
    copy.splice(target, 0, item);
    updateModule(mIdx, { topics: copy.map((t, i) => ({ ...t, order: i + 1 })) });
  };

  // Study Notes
  const addStudyNote = (mIdx: number, tIdx: number) => {
    const topic = modules[mIdx]?.topics[tIdx];
    if (!topic) return;
    updateTopic(mIdx, tIdx, {
      studyNotes: [
        ...topic.studyNotes,
        { noteId: makeUid('NOTE'), title: '', content: '' },
      ],
    });
  };

  const updateStudyNote = (
    mIdx: number,
    tIdx: number,
    nIdx: number,
    patch: { title?: string; content?: string }
  ) => {
    const topic = modules[mIdx]?.topics[tIdx];
    if (!topic) return;
    updateTopic(mIdx, tIdx, {
      studyNotes: topic.studyNotes.map((n, i) => (i === nIdx ? { ...n, ...patch } : n)),
    });
  };

  const removeStudyNote = (mIdx: number, tIdx: number, nIdx: number) => {
    const topic = modules[mIdx]?.topics[tIdx];
    if (!topic) return;
    updateTopic(mIdx, tIdx, {
      studyNotes: topic.studyNotes.filter((_, i) => i !== nIdx),
    });
  };

  // Key Concepts
  const addKeyConcept = (mIdx: number, tIdx: number) => {
    const topic = modules[mIdx]?.topics[tIdx];
    if (!topic) return;
    updateTopic(mIdx, tIdx, {
      keyConcepts: [
        ...topic.keyConcepts,
        { conceptId: makeUid('CON'), title: '', content: '' },
      ],
    });
  };

  const updateKeyConcept = (
    mIdx: number,
    tIdx: number,
    cIdx: number,
    patch: { title?: string; content?: string }
  ) => {
    const topic = modules[mIdx]?.topics[tIdx];
    if (!topic) return;
    updateTopic(mIdx, tIdx, {
      keyConcepts: topic.keyConcepts.map((c, i) => (i === cIdx ? { ...c, ...patch } : c)),
    });
  };

  const removeKeyConcept = (mIdx: number, tIdx: number, cIdx: number) => {
    const topic = modules[mIdx]?.topics[tIdx];
    if (!topic) return;
    updateTopic(mIdx, tIdx, {
      keyConcepts: topic.keyConcepts.filter((_, i) => i !== cIdx),
    });
  };

  // Practical Examples
  const addPracticalExample = (mIdx: number, tIdx: number) => {
    const topic = modules[mIdx]?.topics[tIdx];
    if (!topic) return;
    updateTopic(mIdx, tIdx, {
      practicalExamples: [
        ...topic.practicalExamples,
        { exampleId: makeUid('EX'), title: '', content: '' },
      ],
    });
  };

  const updatePracticalExample = (
    mIdx: number,
    tIdx: number,
    eIdx: number,
    patch: { title?: string; content?: string }
  ) => {
    const topic = modules[mIdx]?.topics[tIdx];
    if (!topic) return;
    updateTopic(mIdx, tIdx, {
      practicalExamples: topic.practicalExamples.map((ex, i) =>
        i === eIdx ? { ...ex, ...patch } : ex
      ),
    });
  };

  const removePracticalExample = (mIdx: number, tIdx: number, eIdx: number) => {
    const topic = modules[mIdx]?.topics[tIdx];
    if (!topic) return;
    updateTopic(mIdx, tIdx, {
      practicalExamples: topic.practicalExamples.filter((_, i) => i !== eIdx),
    });
  };

  const curriculumSummary = useMemo(() => {
    let topicCount = 0;
    let noteCount = 0;
    let conceptCount = 0;
    let exampleCount = 0;

    for (const m of modules) {
      topicCount += m.topics.length;
      for (const t of m.topics) {
        noteCount += t.studyNotes.length;
        conceptCount += t.keyConcepts.length;
        exampleCount += t.practicalExamples.length;
      }
    }

    return {
      moduleCount: modules.length,
      topicCount,
      noteCount,
      conceptCount,
      exampleCount,
    };
  }, [modules]);

  const validateBeforeSave = (): string | null => {
    if (!courseName.trim()) {
      setActiveSection('basic');
      return 'Course Title is required in Basic Information.';
    }
    if (!courseId.trim()) {
      setActiveSection('basic');
      return 'Unique Course ID is required in Basic Information.';
    }
    const priceNum = Number(price);
    if (Number.isNaN(priceNum) || priceNum < 0) {
      setActiveSection('details');
      return 'Course Price must be a valid non-negative INR amount.';
    }
    if (startDate && endDate && new Date(endDate) < new Date(startDate)) {
      setActiveSection('details');
      return 'End Date cannot be earlier than Start Date.';
    }
    if (
      thumbnail.trim() &&
      !(
        thumbnail.trim().startsWith('/') ||
        thumbnail.trim().startsWith('http://') ||
        thumbnail.trim().startsWith('https://')
      )
    ) {
      setActiveSection('details');
      return 'Course Thumbnail URL must start with https://, http://, or /.';
    }

    const seenModIds = new Set<string>();
    for (let mIdx = 0; mIdx < modules.length; mIdx++) {
      const mod = modules[mIdx];
      if (!mod.title.trim()) {
        setActiveSection('modules');
        return `Module #${mIdx + 1} requires a Module Title.`;
      }
      if (!mod.moduleId.trim()) {
        setActiveSection('modules');
        return `Module "${mod.title}" requires a Module ID.`;
      }
      if (seenModIds.has(mod.moduleId.trim())) {
        setActiveSection('modules');
        return `Duplicate Module ID "${mod.moduleId}". Every module ID must be unique.`;
      }
      seenModIds.add(mod.moduleId.trim());

      const seenTopIds = new Set<string>();
      for (let tIdx = 0; tIdx < mod.topics.length; tIdx++) {
        const topic = mod.topics[tIdx];
        if (!topic.title.trim()) {
          setActiveSection('topics');
          setSelectedModuleIndex(mIdx);
          return `Topic #${tIdx + 1} in module "${mod.title}" requires a Topic Title.`;
        }
        if (!topic.topicId.trim()) {
          setActiveSection('topics');
          setSelectedModuleIndex(mIdx);
          return `Topic "${topic.title}" requires a Topic ID.`;
        }
        if (seenTopIds.has(topic.topicId.trim())) {
          setActiveSection('topics');
          setSelectedModuleIndex(mIdx);
          return `Duplicate Topic ID "${topic.topicId}" in module "${mod.title}".`;
        }
        seenTopIds.add(topic.topicId.trim());

        for (let nIdx = 0; nIdx < topic.studyNotes.length; nIdx++) {
          const note = topic.studyNotes[nIdx];
          if (!note.title.trim() || !note.content.trim()) {
            setActiveSection('topics');
            setSelectedModuleIndex(mIdx);
            setExpandedTopicIds((prev) => ({ ...prev, [topic.topicId]: true }));
            return `Study Note #${nIdx + 1} in topic "${topic.title}" requires both a title and content.`;
          }
        }

        for (let cIdx = 0; cIdx < topic.keyConcepts.length; cIdx++) {
          const concept = topic.keyConcepts[cIdx];
          if (!concept.content.trim()) {
            setActiveSection('topics');
            setSelectedModuleIndex(mIdx);
            setExpandedTopicIds((prev) => ({ ...prev, [topic.topicId]: true }));
            return `Key Concept #${cIdx + 1} in topic "${topic.title}" cannot be empty.`;
          }
        }

        for (let eIdx = 0; eIdx < topic.practicalExamples.length; eIdx++) {
          const ex = topic.practicalExamples[eIdx];
          if (!ex.title.trim() || !ex.content.trim()) {
            setActiveSection('topics');
            setSelectedModuleIndex(mIdx);
            setExpandedTopicIds((prev) => ({ ...prev, [topic.topicId]: true }));
            return `Practical Example #${eIdx + 1} in topic "${topic.title}" requires both a title and explanation.`;
          }
        }
      }
    }

    return null;
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError(null);

    const validationError = validateBeforeSave();
    if (validationError) {
      setError(validationError);
      return;
    }

    setSaving(true);
    try {
      const payload = {
        courseId: courseId.trim(),
        courseName: courseName.trim(),
        category,
        track,
        difficulty,
        description: description.trim(),
        instructorName: instructorName.trim(),
        instructorRole: instructorRole.trim(),
        trainer: trainerId || null,
        duration: duration.trim(),
        price: Number(price),
        startDate: startDate || null,
        endDate: endDate || null,
        thumbnail: thumbnail.trim(),
        status,
        syncEnrollments: isEdit ? syncEnrollments : false,
        modules: modules.map((m, mIdx) => ({
          moduleId: m.moduleId.trim(),
          title: m.title.trim(),
          description: m.description.trim(),
          order: mIdx + 1,
          topics: m.topics.map((t, tIdx) => ({
            topicId: t.topicId.trim(),
            title: t.title.trim(),
            duration: t.duration.trim(),
            summary: t.summary.trim(),
            order: tIdx + 1,
            studyNotes: t.studyNotes.map((n) => ({
              noteId: n.noteId,
              title: n.title.trim(),
              content: n.content.trim(),
            })),
            keyConcepts: t.keyConcepts.map((kc) => ({
              conceptId: kc.conceptId,
              title: (kc.title || '').trim(),
              content: kc.content.trim(),
            })),
            practicalExamples: t.practicalExamples.map((ex) => ({
              exampleId: ex.exampleId,
              title: ex.title.trim(),
              content: ex.content.trim(),
            })),
          })),
        })),
      };

      if (isEdit && editingCourse) {
        await apiRequest(`/api/courses/${editingCourse._id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        onSaved(`${courseName.trim()} updated and synced to MongoDB Atlas.`);
      } else {
        await apiRequest('/api/courses', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        onSaved(`${courseName.trim()} created with ${modules.length} module(s).`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save course.');
    } finally {
      setSaving(false);
    }
  };

  const currentSectionIndex = SECTIONS.findIndex((s) => s.id === activeSection);
  const selectedModule = modules[selectedModuleIndex] || null;

  return (
    <div className="space-y-5">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Courses</span>
          </button>
          <div className="min-w-0">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100 truncate">
              {isEdit ? `Edit Course — ${courseId || editingCourse?.courseId}` : 'Create New Course'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              Configure full curriculum structure, modules, topics, study notes, and publishing state for LearnSphere User
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => handleSubmit()}
            disabled={saving || loadingFullCourse}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{saving ? 'Saving Course...' : isEdit ? 'Save Course Changes' : 'Publish & Save Course'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 dark:border-red-900/70 bg-red-50 dark:bg-red-950/30 px-4 py-3 flex items-start gap-2.5 text-xs text-red-700 dark:text-red-300">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {loadingFullCourse ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-xs text-slate-500">
          Loading course curriculum from MongoDB Atlas...
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Section Navigator */}
          <aside className="lg:col-span-3 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 shadow-2xs space-y-1">
            {SECTIONS.map((sec) => {
              const Icon = sec.icon;
              const isActive = sec.id === activeSection;
              let countLabel = '';
              if (sec.id === 'modules') countLabel = `${curriculumSummary.moduleCount}`;
              if (sec.id === 'topics') countLabel = `${curriculumSummary.topicCount}`;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => setActiveSection(sec.id)}
                  className={`w-full flex items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-left text-xs font-medium transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-indigo-50/90 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 ring-1 ring-indigo-200/80 dark:ring-indigo-800/60'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span className="font-mono text-[11px] opacity-70">{sec.step}.</span>
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{sec.label}</span>
                  </span>
                  {countLabel && (
                    <span className="font-mono text-[11px] tabular-nums opacity-75">
                      {countLabel}
                    </span>
                  )}
                </button>
              );
            })}

            <div className="pt-3 mt-2 border-t border-slate-200/80 dark:border-slate-800 px-2.5 pb-1 text-[11px] text-slate-500 dark:text-slate-400 space-y-1">
              <div className="flex justify-between tabular-nums">
                <span>Modules</span>
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {curriculumSummary.moduleCount}
                </span>
              </div>
              <div className="flex justify-between tabular-nums">
                <span>Topics</span>
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {curriculumSummary.topicCount}
                </span>
              </div>
              <div className="flex justify-between tabular-nums">
                <span>Notes / Concepts / Ex.</span>
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {curriculumSummary.noteCount} / {curriculumSummary.conceptCount} /{' '}
                  {curriculumSummary.exampleCount}
                </span>
              </div>
            </div>
          </aside>

          {/* Right Form Canvas */}
          <div className="lg:col-span-9 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-2xs space-y-6">
            {/* Section 1: Basic Information */}
            {activeSection === 'basic' && (
              <div className="space-y-4 text-xs">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    01. Basic Information
                  </h3>
                  <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                    Define the course identity, category, learning track, and public catalogue overview.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Unique Course ID *
                    </label>
                    <input
                      type="text"
                      value={courseId}
                      onChange={(e) => setCourseId(e.target.value)}
                      placeholder="e.g., CRS-105"
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono text-slate-900 dark:text-slate-100"
                      required
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Course Title *
                    </label>
                    <input
                      type="text"
                      value={courseName}
                      onChange={(e) => setCourseName(e.target.value)}
                      placeholder="e.g., Full-Stack React & Node.js Engineering"
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Course Category *
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value as CourseCategory)}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
                    >
                      <option value="Technical">Technical</option>
                      <option value="Non-Technical">Non-Technical</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Course Track *
                    </label>
                    <select
                      value={track}
                      onChange={(e) => setTrack(e.target.value as CourseTrack)}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
                    >
                      {TRACK_OPTIONS.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Course Description
                  </label>
                  <textarea
                    rows={4}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Describe learning outcomes, target audience, and real-world projects included in this course..."
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>
            )}

            {/* Section 2: Instructor Information */}
            {activeSection === 'instructor' && (
              <div className="space-y-4 text-xs">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    02. Instructor Information
                  </h3>
                  <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                    Link an active institute trainer and configure the instructor name and role displayed in LearnSphere User.
                  </p>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Link Active Staff Trainer (Optional)
                  </label>
                  <select
                    value={trainerId}
                    onChange={(e) => handleTrainerSelect(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
                  >
                    <option value="">Unassigned / External Instructor</option>
                    {staff.map((s) => (
                      <option key={s._id} value={s._id}>
                        {s.fullName} ({s.staffId} · {s.handlingSubject})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Instructor Name
                    </label>
                    <input
                      type="text"
                      value={instructorName}
                      onChange={(e) => setInstructorName(e.target.value)}
                      placeholder="e.g., Madhu Krishnan"
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Instructor Role
                    </label>
                    <input
                      type="text"
                      value={instructorRole}
                      onChange={(e) => setInstructorRole(e.target.value)}
                      placeholder="e.g., Lead Full-Stack Mentor"
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Section 3: Course Details */}
            {activeSection === 'details' && (
              <div className="space-y-4 text-xs">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    03. Course Details &amp; Pricing
                  </h3>
                  <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                    Configure difficulty level, duration, INR tuition pricing, batch schedule, and thumbnail artwork.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Difficulty Level *
                    </label>
                    <select
                      value={difficulty}
                      onChange={(e) => setDifficulty(e.target.value as CourseDifficulty)}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
                    >
                      {DIFFICULTY_OPTIONS.map((lvl) => (
                        <option key={lvl} value={lvl}>
                          {lvl}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Course Duration
                    </label>
                    <input
                      type="text"
                      value={duration}
                      onChange={(e) => setDuration(e.target.value)}
                      placeholder="e.g., 12 Weeks"
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Course Price (₹ INR) *
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100 tabular-nums"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Start Date
                    </label>
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      End Date
                    </label>
                    <input
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block font-medium text-slate-700 dark:text-slate-300">
                    Course Image / Thumbnail URL (Optional)
                  </label>
                  <input
                    type="text"
                    value={thumbnail}
                    onChange={(e) => setThumbnail(e.target.value)}
                    placeholder="https://example.com/course-cover.jpg"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
                  />
                  <div className="pt-1 flex items-center gap-4">
                    <div className="h-20 w-36 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 overflow-hidden flex items-center justify-center shrink-0">
                      {thumbnail.trim() && !thumbFailed ? (
                        <img
                          src={thumbnail.trim()}
                          alt={courseName || 'Course thumbnail preview'}
                          referrerPolicy="no-referrer"
                          onError={() => setThumbFailed(true)}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex flex-col items-center gap-1 text-slate-400">
                          <ImageIcon className="h-4 w-4" />
                          <span className="text-[10px]">No preview</span>
                        </div>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Provide a valid <span className="font-mono">https://</span> image URL or relative path if your LearnSphere User catalogue displays course cover thumbnails.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Section 4: Course Modules */}
            {activeSection === 'modules' && (
              <div className="space-y-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      04. Course Modules ({modules.length})
                    </h3>
                    <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                      Add, edit, reorder, or remove curriculum modules. Proceed to Section 05 to add topics and learning content inside each module.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={addModule}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Module</span>
                  </button>
                </div>

                {modules.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 py-10 px-4 text-center space-y-2">
                    <p className="font-medium text-slate-700 dark:text-slate-200">
                      No modules added yet
                    </p>
                    <p className="text-slate-500 dark:text-slate-400">
                      Click &ldquo;Add Module&rdquo; to start structuring the course syllabus.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl">
                    {modules.map((mod, mIdx) => (
                      <div key={mod.moduleId} className="p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                              Module {mIdx + 1}
                            </span>
                            <span className="text-slate-400">·</span>
                            <span className="text-[11px] text-slate-500 tabular-nums">
                              {mod.topics.length} topic(s)
                            </span>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedModuleIndex(mIdx);
                                setActiveSection('topics');
                              }}
                              className="rounded-md px-2.5 py-1 text-[11px] font-medium text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 cursor-pointer"
                            >
                              Manage Topics
                            </button>
                            <button
                              type="button"
                              onClick={() => moveModule(mIdx, -1)}
                              disabled={mIdx === 0}
                              title="Move module up"
                              className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveModule(mIdx, 1)}
                              disabled={mIdx === modules.length - 1}
                              title="Move module down"
                              className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteModule(mIdx)}
                              title="Delete module"
                              className="rounded-md p-1.5 text-slate-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                              Module ID *
                            </label>
                            <input
                              type="text"
                              value={mod.moduleId}
                              onChange={(e) => updateModule(mIdx, { moduleId: e.target.value })}
                              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono"
                              required
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                              Module Title *
                            </label>
                            <input
                              type="text"
                              value={mod.title}
                              onChange={(e) => updateModule(mIdx, { title: e.target.value })}
                              placeholder="e.g., Foundations of Component Architecture"
                              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                              required
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                            Module Description
                          </label>
                          <textarea
                            rows={2}
                            value={mod.description}
                            onChange={(e) => updateModule(mIdx, { description: e.target.value })}
                            placeholder="Summarize what learners achieve in this module..."
                            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Section 5: Topics & Learning Content */}
            {activeSection === 'topics' && (
              <div className="space-y-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      05. Topics &amp; Learning Content
                    </h3>
                    <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                      Select a module to add ordered topics along with study notes, key concepts, and practical examples.
                    </p>
                  </div>
                  {selectedModule && (
                    <button
                      type="button"
                      onClick={() => addTopic(selectedModuleIndex)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add Topic</span>
                    </button>
                  )}
                </div>

                {modules.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 py-10 px-4 text-center space-y-2">
                    <p className="font-medium text-slate-700 dark:text-slate-200">
                      Create at least one module first
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveSection('modules')}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700 cursor-pointer"
                    >
                      Go to Course Modules
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {/* Module Switcher Tabs */}
                    <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80">
                      {modules.map((m, idx) => (
                        <button
                          key={m.moduleId}
                          type="button"
                          onClick={() => setSelectedModuleIndex(idx)}
                          className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                            idx === selectedModuleIndex
                              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xs'
                              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                          }`}
                        >
                          {idx + 1}. {m.title.trim() || m.moduleId} ({m.topics.length})
                        </button>
                      ))}
                    </div>

                    {selectedModule && selectedModule.topics.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 py-10 px-4 text-center space-y-2">
                        <p className="font-medium text-slate-700 dark:text-slate-200">
                          No topics in &ldquo;{selectedModule.title || selectedModule.moduleId}&rdquo;
                        </p>
                        <p className="text-slate-500 dark:text-slate-400">
                          Click &ldquo;Add Topic&rdquo; to create lessons, study notes, key concepts, and practical examples.
                        </p>
                      </div>
                    ) : (
                      selectedModule && (
                        <div className="space-y-4">
                          {selectedModule.topics.map((topic, tIdx) => {
                            const isExpanded = expandedTopicIds[topic.topicId] ?? true;
                            return (
                              <div
                                key={topic.topicId}
                                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/40 overflow-hidden"
                              >
                                {/* Topic Header */}
                                <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedTopicIds((prev) => ({
                                        ...prev,
                                        [topic.topicId]: !isExpanded,
                                      }))
                                    }
                                    className="flex items-center gap-2 text-left font-medium text-slate-900 dark:text-slate-100 cursor-pointer"
                                  >
                                    <span className="font-mono text-[11px] text-indigo-600 dark:text-indigo-400">
                                      Topic {tIdx + 1}
                                    </span>
                                    <span>{topic.title.trim() || 'Untitled Topic'}</span>
                                    <span className="text-[11px] text-slate-400 font-normal">
                                      · {topic.studyNotes.length} notes · {topic.keyConcepts.length} concepts · {topic.practicalExamples.length} examples
                                    </span>
                                  </button>

                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => moveTopic(selectedModuleIndex, tIdx, -1)}
                                      disabled={tIdx === 0}
                                      title="Move topic up"
                                      className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                                    >
                                      <ArrowUp className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => moveTopic(selectedModuleIndex, tIdx, 1)}
                                      disabled={tIdx === selectedModule.topics.length - 1}
                                      title="Move topic down"
                                      className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                                    >
                                      <ArrowDown className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => deleteTopic(selectedModuleIndex, tIdx)}
                                      title="Delete topic"
                                      className="rounded-md p-1.5 text-slate-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                </div>

                                {isExpanded && (
                                  <div className="p-4 space-y-5">
                                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                                      <div>
                                        <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                                          Topic ID *
                                        </label>
                                        <input
                                          type="text"
                                          value={topic.topicId}
                                          onChange={(e) =>
                                            updateTopic(selectedModuleIndex, tIdx, {
                                              topicId: e.target.value,
                                            })
                                          }
                                          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono"
                                          required
                                        />
                                      </div>
                                      <div className="sm:col-span-2">
                                        <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                                          Topic Title *
                                        </label>
                                        <input
                                          type="text"
                                          value={topic.title}
                                          onChange={(e) =>
                                            updateTopic(selectedModuleIndex, tIdx, {
                                              title: e.target.value,
                                            })
                                          }
                                          placeholder="e.g., State Management with React Hooks"
                                          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                                          required
                                        />
                                      </div>
                                      <div>
                                        <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                                          Topic Duration
                                        </label>
                                        <input
                                          type="text"
                                          value={topic.duration}
                                          onChange={(e) =>
                                            updateTopic(selectedModuleIndex, tIdx, {
                                              duration: e.target.value,
                                            })
                                          }
                                          placeholder="e.g., 45 mins"
                                          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                                        />
                                      </div>
                                    </div>

                                    <div>
                                      <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                                        Topic Summary
                                      </label>
                                      <textarea
                                        rows={2}
                                        value={topic.summary}
                                        onChange={(e) =>
                                          updateTopic(selectedModuleIndex, tIdx, {
                                            summary: e.target.value,
                                          })
                                        }
                                        placeholder="Concise summary of what this topic covers..."
                                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                                      />
                                    </div>

                                    {/* Study Notes */}
                                    <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800 space-y-2.5">
                                      <div className="flex items-center justify-between gap-2">
                                        <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200">
                                          <FileText className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                                          <span>Study Notes ({topic.studyNotes.length})</span>
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => addStudyNote(selectedModuleIndex, tIdx)}
                                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 cursor-pointer"
                                        >
                                          <Plus className="h-3 w-3" />
                                          <span>Add Study Note</span>
                                        </button>
                                      </div>

                                      {topic.studyNotes.map((note, nIdx) => (
                                        <div
                                          key={note.noteId}
                                          className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3"
                                        >
                                          <div className="flex items-center justify-between gap-2">
                                            <input
                                              type="text"
                                              value={note.title}
                                              onChange={(e) =>
                                                updateStudyNote(selectedModuleIndex, tIdx, nIdx, {
                                                  title: e.target.value,
                                                })
                                              }
                                              placeholder="Study note title *"
                                              className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 font-medium"
                                            />
                                            <button
                                              type="button"
                                              onClick={() =>
                                                removeStudyNote(selectedModuleIndex, tIdx, nIdx)
                                              }
                                              title="Remove study note"
                                              className="rounded-md p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                                            >
                                              <Trash2 className="h-3.5 w-3.5" />
                                            </button>
                                          </div>
                                          <textarea
                                            rows={3}
                                            value={note.content}
                                            onChange={(e) =>
                                              updateStudyNote(selectedModuleIndex, tIdx, nIdx, {
                                                content: e.target.value,
                                              })
                                            }
                                            placeholder="Detailed study note content *"
                                            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5"
                                          />
                                        </div>
                                      ))}
                                    </div>

                                    {/* Key Concepts */}
                                    <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800 space-y-2.5">
                                      <div className="flex items-center justify-between gap-2">
                                        <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200">
                                          <Lightbulb className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                                          <span>Key Concepts ({topic.keyConcepts.length})</span>
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => addKeyConcept(selectedModuleIndex, tIdx)}
                                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 cursor-pointer"
                                        >
                                          <Plus className="h-3 w-3" />
                                          <span>Add Key Concept</span>
                                        </button>
                                      </div>

                                      {topic.keyConcepts.map((concept, cIdx) => (
                                        <div
                                          key={concept.conceptId}
                                          className="flex flex-col gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3"
                                        >
                                          <div className="flex items-center justify-between gap-2">
                                            <input
                                              type="text"
                                              value={concept.title || ''}
                                              onChange={(e) =>
                                                updateKeyConcept(selectedModuleIndex, tIdx, cIdx, {
                                                  title: e.target.value,
                                                })
                                              }
                                              placeholder="Concept label (optional)"
                                              className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 font-medium"
                                            />
                                            <button
                                              type="button"
                                              onClick={() =>
                                                removeKeyConcept(selectedModuleIndex, tIdx, cIdx)
                                              }
                                              title="Remove key concept"
                                              className="rounded-md p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                                            >
                                              <Trash2 className="h-3.5 w-3.5" />
                                            </button>
                                          </div>
                                          <textarea
                                            rows={2}
                                            value={concept.content}
                                            onChange={(e) =>
                                              updateKeyConcept(selectedModuleIndex, tIdx, cIdx, {
                                                content: e.target.value,
                                              })
                                            }
                                            placeholder="Key concept explanation *"
                                            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5"
                                          />
                                        </div>
                                      ))}
                                    </div>

                                    {/* Practical Examples */}
                                    <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800 space-y-2.5">
                                      <div className="flex items-center justify-between gap-2">
                                        <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200">
                                          <Code2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                                          <span>
                                            Practical Examples ({topic.practicalExamples.length})
                                          </span>
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            addPracticalExample(selectedModuleIndex, tIdx)
                                          }
                                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 cursor-pointer"
                                        >
                                          <Plus className="h-3 w-3" />
                                          <span>Add Practical Example</span>
                                        </button>
                                      </div>

                                      {topic.practicalExamples.map((ex, eIdx) => (
                                        <div
                                          key={ex.exampleId}
                                          className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3"
                                        >
                                          <div className="flex items-center justify-between gap-2">
                                            <input
                                              type="text"
                                              value={ex.title}
                                              onChange={(e) =>
                                                updatePracticalExample(
                                                  selectedModuleIndex,
                                                  tIdx,
                                                  eIdx,
                                                  { title: e.target.value }
                                                )
                                              }
                                              placeholder="Example title or label *"
                                              className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 font-medium"
                                            />
                                            <button
                                              type="button"
                                              onClick={() =>
                                                removePracticalExample(
                                                  selectedModuleIndex,
                                                  tIdx,
                                                  eIdx
                                                )
                                              }
                                              title="Remove practical example"
                                              className="rounded-md p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                                            >
                                              <Trash2 className="h-3.5 w-3.5" />
                                            </button>
                                          </div>
                                          <textarea
                                            rows={3}
                                            value={ex.content}
                                            onChange={(e) =>
                                              updatePracticalExample(
                                                selectedModuleIndex,
                                                tIdx,
                                                eIdx,
                                                { content: e.target.value }
                                              )
                                            }
                                            placeholder="Example walkthrough, scenario, or code explanation *"
                                            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 font-mono text-[11px]"
                                          />
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Section 6: Course Publishing */}
            {activeSection === 'publishing' && (
              <div className="space-y-5 text-xs">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    06. Course Publishing &amp; Review
                  </h3>
                  <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                    Select publishing status and verify LearnSphere User public API visibility before saving to MongoDB Atlas.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Course Status *
                    </label>
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value as CourseStatus)}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
                    >
                      {STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 flex items-start gap-2.5">
                    <CheckCircle2
                      className={`h-4 w-4 shrink-0 mt-0.5 ${
                        status === 'Archived' ? 'text-slate-400' : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    />
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {status === 'Archived'
                          ? 'Hidden from LearnSphere User'
                          : 'Visible in LearnSphere User Catalogue'}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {status === 'Archived'
                          ? 'Archived courses are excluded from GET /api/public/courses while preserving enrollments.'
                          : 'Returned via GET /api/public/courses with complete modules, topics, notes, concepts, and examples.'}
                      </p>
                    </div>
                  </div>
                </div>

                {isEdit && (
                  <label className="flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={syncEnrollments}
                      onChange={(e) => setSyncEnrollments(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    <span>Update total course fee on active student enrollments if price changed</span>
                  </label>
                )}

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-200 dark:divide-slate-800">
                  <div className="px-4 py-3 flex justify-between">
                    <span className="text-slate-500">Course ID &amp; Title</span>
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      <span className="font-mono mr-2">{courseId || 'Auto'}</span>
                      {courseName || 'Untitled'}
                    </span>
                  </div>
                  <div className="px-4 py-3 flex justify-between">
                    <span className="text-slate-500">Classification</span>
                    <span className="text-slate-800 dark:text-slate-200">
                      {category} · {track} · {difficulty}
                    </span>
                  </div>
                  <div className="px-4 py-3 flex justify-between">
                    <span className="text-slate-500">Instructor</span>
                    <span className="text-slate-800 dark:text-slate-200">
                      {instructorName || 'Unassigned'}
                      {instructorRole ? ` (${instructorRole})` : ''}
                    </span>
                  </div>
                  <div className="px-4 py-3 flex justify-between">
                    <span className="text-slate-500">Fee &amp; Duration</span>
                    <span className="tabular-nums font-medium text-slate-900 dark:text-slate-100">
                      {formatINR(Number(price) || 0)}
                      {duration ? ` · ${duration}` : ''}
                    </span>
                  </div>
                  <div className="px-4 py-3 flex justify-between">
                    <span className="text-slate-500">Curriculum Content</span>
                    <span className="tabular-nums text-slate-800 dark:text-slate-200">
                      {curriculumSummary.moduleCount} Modules · {curriculumSummary.topicCount} Topics ·{' '}
                      {curriculumSummary.noteCount} Notes · {curriculumSummary.conceptCount} Concepts ·{' '}
                      {curriculumSummary.exampleCount} Examples
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Section Footer Pagination */}
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                disabled={currentSectionIndex === 0}
                onClick={() => setActiveSection(SECTIONS[currentSectionIndex - 1].id)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
              >
                Previous Section
              </button>

              <div className="flex items-center gap-2">
                {currentSectionIndex < SECTIONS.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setActiveSection(SECTIONS[currentSectionIndex + 1].id)}
                    className="rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-xs font-medium text-white dark:text-slate-900 hover:opacity-90 cursor-pointer"
                  >
                    Next: {SECTIONS[currentSectionIndex + 1].label}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleSubmit()}
                    disabled={saving || loadingFullCourse}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>{saving ? 'Saving Course...' : isEdit ? 'Save Changes' : 'Create Course'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
