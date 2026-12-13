import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Code2,
  FileJson,
  FileText,
  Globe,
  Layers,
  Lightbulb,
  PlayCircle,
  Plus,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Modal } from '../components/ui/Modal';
import { Toast, type ToastMessage } from '../components/ui/Toast';
import { apiRequest } from '../services/api';
import type {
  CourseDifficulty,
  CourseItem,
  CourseModuleItem,
  CourseTopicItem,
  QuizQuestionItem,
} from '../types';

const DEFAULT_VIDEO_URL = 'https://youtu.be/XIR20HH8mNY?si=uk-uSveAObOHxv1i';

type ContentTab = 'video' | 'curriculum' | 'quiz';

function extractYouTubeId(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    if (host === 'youtu.be') {
      const seg = parsed.pathname.split('/').filter(Boolean)[0] || '';
      return /^[a-zA-Z0-9_-]{6,20}$/.test(seg) ? seg : '';
    }
    if (
      host === 'youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'youtube-nocookie.com'
    ) {
      const v = parsed.searchParams.get('v')?.trim() || '';
      if (/^[a-zA-Z0-9_-]{6,20}$/.test(v)) return v;
      const parts = parsed.pathname.split('/').filter(Boolean);
      if (
        parts.length >= 2 &&
        ['embed', 'shorts', 'live', 'v'].includes(parts[0])
      ) {
        return /^[a-zA-Z0-9_-]{6,20}$/.test(parts[1]) ? parts[1] : '';
      }
    }
    return '';
  } catch {
    return '';
  }
}

function makeUid(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
}

export function CourseContentBuilderPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [course, setCourse] = useState<CourseItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [activeTab, setActiveTab] = useState<ContentTab>('curriculum');

  // Editable Course Metadata & Video
  const [slug, setSlug] = useState('');
  const [level, setLevel] = useState<CourseDifficulty>('Beginner');
  const [track, setTrack] = useState('Foundation Skills');
  const [videoUrl, setVideoUrl] = useState(DEFAULT_VIDEO_URL);
  const [quizPassMarks, setQuizPassMarks] = useState(9);
  const [isPublished, setIsPublished] = useState(false);

  // Modules & Topics
  const [modules, setModules] = useState<CourseModuleItem[]>([]);
  const [selectedModIdx, setSelectedModIdx] = useState(0);

  // Quiz (10 MCQs)
  const [quiz, setQuiz] = useState<QuizQuestionItem[]>([]);

  // JSON Import modal
  const [jsonModalOpen, setJsonModalOpen] = useState(false);
  const [jsonDraft, setJsonDraft] = useState('');
  const [jsonError, setJsonError] = useState<string | null>(null);

  const loadCourse = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ success: boolean; data: CourseItem }>(
        `/api/courses/${id}`
      );
      const c = res.data;
      setCourse(c);
      setSlug(c.slug || '');
      setLevel(c.level || c.difficulty || 'Beginner');
      setTrack(c.track || 'Foundation Skills');
      setVideoUrl(c.videoUrl || DEFAULT_VIDEO_URL);
      setQuizPassMarks(c.quizPassMarks || 9);
      setIsPublished(Boolean(c.isPublished));

      const normalizedMods: CourseModuleItem[] = Array.isArray(c.modules)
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
                  practicalExample:
                    t.practicalExample ||
                    (t.practicalExamples?.[0]
                      ? {
                          label: t.practicalExamples[0].title,
                          content: t.practicalExamples[0].content,
                        }
                      : { label: '', content: '' }),
                  practicalExamples: Array.isArray(t.practicalExamples)
                    ? t.practicalExamples
                    : [],
                }))
              : [],
          }))
        : [];

      setModules(normalizedMods);
      setSelectedModIdx(0);

      const loadedQuiz: QuizQuestionItem[] = Array.isArray(c.quiz)
        ? c.quiz.map((q, idx) => ({
            questionId: q.questionId || `Q-${idx + 1}`,
            question: q.question || '',
            options: [
              q.options?.[0] || '',
              q.options?.[1] || '',
              q.options?.[2] || '',
              q.options?.[3] || '',
            ],
            correctIndex:
              q.correctIndex >= 0 && q.correctIndex <= 3
                ? (q.correctIndex as 0 | 1 | 2 | 3)
                : 0,
            explanation: q.explanation || '',
          }))
        : [];
      setQuiz(loadedQuiz);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load course content.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadCourse();
  }, [loadCourse]);

  const parsedVideoId = useMemo(
    () => extractYouTubeId(videoUrl || DEFAULT_VIDEO_URL),
    [videoUrl]
  );

  const validQuizCount = useMemo(
    () =>
      quiz.filter(
        (q) =>
          q.question.trim().length > 0 &&
          q.options.every((opt) => opt.trim().length > 0)
      ).length,
    [quiz]
  );

  const canPublish = modules.length >= 1 && quiz.length === 10 && validQuizCount === 10;

  const selectedModule = modules[selectedModIdx] || null;

  // Module mutations
  const addModule = () => {
    const nextMod: CourseModuleItem = {
      moduleId: makeUid('MOD'),
      title: `Module ${modules.length + 1}`,
      description: '',
      order: modules.length + 1,
      topics: [],
    };
    const next = [...modules, nextMod];
    setModules(next);
    setSelectedModIdx(next.length - 1);
  };

  const updateModule = (idx: number, patch: Partial<CourseModuleItem>) => {
    setModules((prev) =>
      prev.map((m, i) => (i === idx ? { ...m, ...patch } : m))
    );
  };

  const removeModule = (idx: number) => {
    setModules((prev) => {
      const filtered = prev
        .filter((_, i) => i !== idx)
        .map((m, i) => ({ ...m, order: i + 1 }));
      setSelectedModIdx((curr) => Math.max(0, Math.min(curr, filtered.length - 1)));
      return filtered;
    });
  };

  const moveModule = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= modules.length) return;
    setModules((prev) => {
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return next.map((m, i) => ({ ...m, order: i + 1 }));
    });
    setSelectedModIdx(target);
  };

  // Topic mutations
  const addTopic = (modIdx: number) => {
    setModules((prev) =>
      prev.map((m, i) => {
        if (i !== modIdx) return m;
        const nextTop: CourseTopicItem = {
          topicId: makeUid('TOP'),
          title: `Topic ${m.topics.length + 1}`,
          duration: '30 mins',
          summary: '',
          order: m.topics.length + 1,
          studyNotes: [],
          keyConcepts: [],
          practicalExample: { label: '', content: '' },
          practicalExamples: [],
        };
        return { ...m, topics: [...m.topics, nextTop] };
      })
    );
  };

  const updateTopic = (
    modIdx: number,
    topIdx: number,
    patch: Partial<CourseTopicItem>
  ) => {
    setModules((prev) =>
      prev.map((m, i) => {
        if (i !== modIdx) return m;
        return {
          ...m,
          topics: m.topics.map((t, j) => (j === topIdx ? { ...t, ...patch } : t)),
        };
      })
    );
  };

  const removeTopic = (modIdx: number, topIdx: number) => {
    setModules((prev) =>
      prev.map((m, i) => {
        if (i !== modIdx) return m;
        return {
          ...m,
          topics: m.topics
            .filter((_, j) => j !== topIdx)
            .map((t, j) => ({ ...t, order: j + 1 })),
        };
      })
    );
  };

  const moveTopic = (modIdx: number, topIdx: number, dir: -1 | 1) => {
    setModules((prev) =>
      prev.map((m, i) => {
        if (i !== modIdx) return m;
        const target = topIdx + dir;
        if (target < 0 || target >= m.topics.length) return m;
        const nextTopics = [...m.topics];
        const [moved] = nextTopics.splice(topIdx, 1);
        nextTopics.splice(target, 0, moved);
        return {
          ...m,
          topics: nextTopics.map((t, j) => ({ ...t, order: j + 1 })),
        };
      })
    );
  };

  // Quiz mutations
  const addQuizQuestion = () => {
    if (quiz.length >= 10) return;
    setQuiz((prev) => [
      ...prev,
      {
        questionId: makeUid('Q'),
        question: '',
        options: ['', '', '', ''],
        correctIndex: 0,
        explanation: '',
      },
    ]);
  };

  const fillTenQuizSlots = () => {
    setQuiz((prev) => {
      const next = [...prev];
      while (next.length < 10) {
        next.push({
          questionId: `Q-${next.length + 1}`,
          question: '',
          options: ['', '', '', ''],
          correctIndex: 0,
          explanation: '',
        });
      }
      return next.slice(0, 10);
    });
  };

  const updateQuizQuestion = (
    idx: number,
    patch: Partial<QuizQuestionItem>
  ) => {
    setQuiz((prev) =>
      prev.map((q, i) => (i === idx ? { ...q, ...patch } : q))
    );
  };

  const removeQuizQuestion = (idx: number) => {
    setQuiz((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleTogglePublish = () => {
    if (!isPublished && !canPublish) {
      setError(
        `Cannot publish course yet: you need at least 1 module (current: ${modules.length}) and 10 complete MCQ questions (current complete: ${validQuizCount}/10).`
      );
      return;
    }
    setError(null);
    setIsPublished((prev) => !prev);
  };

  const handleImportJson = () => {
    setJsonError(null);
    try {
      const parsed = JSON.parse(jsonDraft);
      if (!parsed || typeof parsed !== 'object') {
        setJsonError('JSON must be an object with modules and/or quiz arrays.');
        return;
      }
      if (typeof parsed.videoUrl === 'string' && parsed.videoUrl.trim()) {
        setVideoUrl(parsed.videoUrl.trim());
      }
      if (typeof parsed.slug === 'string') setSlug(parsed.slug.trim());
      if (typeof parsed.track === 'string') setTrack(parsed.track.trim());
      if (['Beginner', 'Intermediate', 'Advanced'].includes(parsed.level)) {
        setLevel(parsed.level);
      }
      if (Array.isArray(parsed.modules)) {
        const importedMods: CourseModuleItem[] = parsed.modules.map(
          (m: any, mIdx: number) => ({
            moduleId: m.moduleId || makeUid('MOD'),
            title: String(m.title || `Module ${mIdx + 1}`),
            description: String(m.description || ''),
            order: mIdx + 1,
            topics: Array.isArray(m.topics)
              ? m.topics.map((t: any, tIdx: number) => ({
                  topicId: t.topicId || makeUid('TOP'),
                  title: String(t.title || `Topic ${tIdx + 1}`),
                  duration: String(t.duration || ''),
                  summary: String(t.summary || ''),
                  order: tIdx + 1,
                  studyNotes: Array.isArray(t.studyNotes)
                    ? t.studyNotes.map((n: any, nIdx: number) =>
                        typeof n === 'string'
                          ? {
                              noteId: makeUid('NOTE'),
                              title: `Note ${nIdx + 1}`,
                              content: n,
                            }
                          : {
                              noteId: n.noteId || makeUid('NOTE'),
                              title: String(n.title || `Note ${nIdx + 1}`),
                              content: String(n.content || ''),
                            }
                      )
                    : [],
                  keyConcepts: Array.isArray(t.keyConcepts)
                    ? t.keyConcepts.map((kc: any) =>
                        typeof kc === 'string'
                          ? { conceptId: makeUid('CON'), title: '', content: kc }
                          : {
                              conceptId: kc.conceptId || makeUid('CON'),
                              title: String(kc.title || ''),
                              content: String(kc.content || ''),
                            }
                      )
                    : [],
                  practicalExample: t.practicalExample
                    ? {
                        label: String(t.practicalExample.label || 'Example'),
                        content: String(t.practicalExample.content || ''),
                      }
                    : { label: '', content: '' },
                  practicalExamples: Array.isArray(t.practicalExamples)
                    ? t.practicalExamples
                    : [],
                }))
              : [],
          })
        );
        setModules(importedMods);
        setSelectedModIdx(0);
      }
      if (Array.isArray(parsed.quiz)) {
        const importedQuiz: QuizQuestionItem[] = parsed.quiz
          .slice(0, 10)
          .map((q: any, qIdx: number) => ({
            questionId: q.questionId || `Q-${qIdx + 1}`,
            question: String(q.question || ''),
            options: [
              String(q.options?.[0] || ''),
              String(q.options?.[1] || ''),
              String(q.options?.[2] || ''),
              String(q.options?.[3] || ''),
            ],
            correctIndex:
              Number(q.correctIndex) >= 0 && Number(q.correctIndex) <= 3
                ? (Number(q.correctIndex) as 0 | 1 | 2 | 3)
                : 0,
            explanation: String(q.explanation || ''),
          }));
        setQuiz(importedQuiz);
      }
      setJsonModalOpen(false);
      setJsonDraft('');
      setToast({
        type: 'success',
        text: 'JSON curriculum/quiz imported into editor. Click "Save All Content" to persist.',
      });
    } catch (err) {
      setJsonError(err instanceof Error ? err.message : 'Invalid JSON syntax.');
    }
  };

  const handleSave = async () => {
    if (!id) return;
    setError(null);
    if (isPublished && !canPublish) {
      setError(
        'To publish this course, add at least 1 module and complete all 10 MCQ quiz questions.'
      );
      return;
    }

    setSaving(true);
    try {
      const preparedModules = modules.map((m, mIdx) => ({
        ...m,
        order: mIdx + 1,
        topics: m.topics.map((t, tIdx) => {
          const singleEx =
            t.practicalExample &&
            (t.practicalExample.label.trim() || t.practicalExample.content.trim())
              ? {
                  label: t.practicalExample.label.trim() || 'Practical Example',
                  content: t.practicalExample.content.trim(),
                }
              : undefined;
          return {
            ...t,
            order: tIdx + 1,
            practicalExample: singleEx,
            practicalExamples:
              t.practicalExamples && t.practicalExamples.length > 0
                ? t.practicalExamples
                : singleEx && singleEx.content
                ? [
                    {
                      exampleId: `EX-${mIdx + 1}-${tIdx + 1}-1`,
                      title: singleEx.label,
                      content: singleEx.content,
                    },
                  ]
                : [],
          };
        }),
      }));

      await apiRequest(`/api/courses/${id}`, {
        method: 'PUT',
        body: JSON.stringify({
          slug: slug.trim() || undefined,
          level,
          difficulty: level,
          track: track.trim() || 'Foundation Skills',
          videoUrl: videoUrl.trim(),
          quizPassMarks: Math.max(1, Math.min(10, Number(quizPassMarks) || 9)),
          quizTotalQuestions: 10,
          isPublished,
          modules: preparedModules,
          quiz,
        }),
      });

      setToast({
        type: 'success',
        text: isPublished
          ? 'Course content saved and published to LearnSphere.'
          : 'Course content saved as draft.',
      });
      await loadCourse();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save course content.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-xs text-slate-500">
        Loading course content workspace...
      </div>
    );
  }

  if (!course) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => navigate('/courses')}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 hover:underline cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Courses
        </button>
        <div className="rounded-xl border border-red-200 bg-red-50 dark:bg-red-950/30 dark:border-red-900 p-4 text-xs text-red-700 dark:text-red-300">
          {error || 'Course not found.'}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-2xs">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => navigate('/courses')}
            className="rounded-lg border border-slate-200 dark:border-slate-700 p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            title="Back to Courses"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-mono text-slate-500 dark:text-slate-400">
              <span>{course.courseId}</span>
              <span>·</span>
              <span>{isPublished ? 'Published' : 'Draft'}</span>
            </div>
            <h2 className="font-display text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100 truncate">
              Content Builder — {course.courseName}
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setJsonModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <FileJson className="h-3.5 w-3.5" />
            <span>Import JSON</span>
          </button>

          <button
            type="button"
            onClick={handleTogglePublish}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
              isPublished
                ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
            }`}
          >
            <Globe className="h-3.5 w-3.5" />
            <span>{isPublished ? 'Published (Click to Unpublish)' : 'Draft (Click to Publish)'}</span>
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{saving ? 'Saving...' : 'Save All Content'}</span>
          </button>
        </div>
      </div>

      <Toast toast={toast} onDismiss={() => setToast(null)} />

      {/* Publish Readiness Checklist Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-4">
          <span
            className={`inline-flex items-center gap-1.5 font-medium ${
              modules.length >= 1
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-amber-700 dark:text-amber-400'
            }`}
          >
            {modules.length >= 1 ? (
              <CheckCircle2 className="h-3.5 w-3.5" />
            ) : (
              <AlertCircle className="h-3.5 w-3.5" />
            )}
            <span>Modules: {modules.length} (min 1 required)</span>
          </span>
          <span
            className={`inline-flex items-center gap-1.5 font-medium ${
              validQuizCount === 10 && quiz.length === 10
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-amber-700 dark:text-amber-400'
            }`}
          >
            {validQuizCount === 10 && quiz.length === 10 ? (
              <CheckCircle2 className="h-3.5 w-3.5" />
            ) : (
              <AlertCircle className="h-3.5 w-3.5" />
            )}
            <span>Final Quiz MCQs: {validQuizCount} / 10 valid</span>
          </span>
          <span className="text-slate-500 dark:text-slate-400">
            Pass mark: {quizPassMarks}/10
          </span>
        </div>

        <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5">
          {(
            [
              { id: 'curriculum', label: 'Modules & Topics', icon: Layers },
              { id: 'video', label: 'Course Video & Meta', icon: PlayCircle },
              { id: 'quiz', label: `Quiz (${quiz.length}/10)`, icon: ClipboardList },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                  activeTab === t.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 px-4 py-2.5 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {/* TAB 1: Course Video & Meta */}
      {activeTab === 'video' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-6 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 text-xs">
            <h3 className="font-semibold text-sm text-slate-900 dark:text-slate-100">
              Video &amp; LearnSphere Catalogue Settings
            </h3>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="font-medium">YouTube Course Video URL</label>
                <button
                  type="button"
                  onClick={() => setVideoUrl(DEFAULT_VIDEO_URL)}
                  className="inline-flex items-center gap-1 text-[11px] text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" /> Reset to Default Video
                </button>
              </div>
              <input
                type="url"
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                placeholder={DEFAULT_VIDEO_URL}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono text-[11px]"
              />
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Supports youtu.be, youtube.com/watch?v=, and /embed/ URLs. Parsed Video ID:{' '}
                <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
                  {parsedVideoId || 'Invalid / Empty (will use default)'}
                </span>
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-medium mb-1">URL Slug</label>
                <input
                  type="text"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  placeholder="mern-stack-development"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Level</label>
                <select
                  value={level}
                  onChange={(e) => setLevel(e.target.value as CourseDifficulty)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                >
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">Track</label>
                <input
                  type="text"
                  value={track}
                  onChange={(e) => setTrack(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Quiz Pass Marks (out of 10)</label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={quizPassMarks}
                  onChange={(e) => setQuizPassMarks(Number(e.target.value) || 9)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                />
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-sm text-slate-900 dark:text-slate-100">
                Live Embedded Preview (youtube-nocookie.com)
              </h3>
              <span className="font-mono text-[11px] text-slate-500">
                {parsedVideoId || '—'}
              </span>
            </div>
            {parsedVideoId ? (
              <div className="aspect-video w-full overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-950">
                <iframe
                  title={`Course video preview for ${course.courseName}`}
                  src={`https://www.youtube-nocookie.com/embed/${parsedVideoId}?rel=0`}
                  className="h-full w-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            ) : (
              <div className="aspect-video w-full rounded-lg border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center text-xs text-slate-500">
                Enter a valid YouTube link to preview video playback.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Modules & Topics Builder */}
      {activeTab === 'curriculum' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Module Sidebar */}
          <div className="lg:col-span-4 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 h-fit">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Modules ({modules.length})
              </h3>
              <button
                type="button"
                onClick={addModule}
                className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Add Module
              </button>
            </div>

            {modules.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-200 dark:border-slate-800 p-6 text-center text-xs text-slate-500">
                No modules yet. Click "Add Module" to start structuring the syllabus.
              </div>
            ) : (
              <div className="space-y-2">
                {modules.map((mod, idx) => (
                  <div
                    key={mod.moduleId}
                    onClick={() => setSelectedModIdx(idx)}
                    className={`rounded-lg border p-3 cursor-pointer transition-colors ${
                      selectedModIdx === idx
                        ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/30'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[11px] font-mono text-indigo-600 dark:text-indigo-400">
                          Module {idx + 1} · {mod.topics.length} topics
                        </div>
                        <div className="font-medium text-xs text-slate-900 dark:text-slate-100 truncate">
                          {mod.title || 'Untitled Module'}
                        </div>
                      </div>
                      <div
                        className="flex items-center gap-0.5 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => moveModule(idx, -1)}
                          disabled={idx === 0}
                          className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                          title="Move up"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveModule(idx, 1)}
                          disabled={idx === modules.length - 1}
                          className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                          title="Move down"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeModule(idx)}
                          className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                          title="Delete module"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right Selected Module & Topics Editor */}
          <div className="lg:col-span-8 space-y-4">
            {selectedModule ? (
              <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-medium mb-1">Module ID</label>
                    <input
                      type="text"
                      value={selectedModule.moduleId}
                      onChange={(e) =>
                        updateModule(selectedModIdx, { moduleId: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-medium mb-1">Module Title</label>
                    <input
                      type="text"
                      value={selectedModule.title}
                      onChange={(e) =>
                        updateModule(selectedModIdx, { title: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-medium mb-1">Module Description</label>
                  <textarea
                    rows={2}
                    value={selectedModule.description}
                    onChange={(e) =>
                      updateModule(selectedModIdx, { description: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                  />
                </div>

                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <div className="font-semibold text-sm flex items-center gap-1.5">
                    <BookOpen className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                    <span>Topics ({selectedModule.topics.length})</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => addTopic(selectedModIdx)}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-900 dark:bg-slate-100 px-3 py-1.5 font-medium text-white dark:text-slate-900 hover:opacity-90 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Topic
                  </button>
                </div>

                {selectedModule.topics.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-slate-200 dark:border-slate-800 py-6 text-center text-slate-500">
                    No topics in this module yet. Click "Add Topic".
                  </div>
                ) : (
                  <div className="space-y-4">
                    {selectedModule.topics.map((topic, tIdx) => (
                      <div
                        key={topic.topicId}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                            Topic {tIdx + 1} · {topic.topicId}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => moveTopic(selectedModIdx, tIdx, -1)}
                              disabled={tIdx === 0}
                              className="p-1 text-slate-500 hover:text-slate-800 disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveTopic(selectedModIdx, tIdx, 1)}
                              disabled={tIdx === selectedModule.topics.length - 1}
                              className="p-1 text-slate-500 hover:text-slate-800 disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeTopic(selectedModIdx, tIdx)}
                              className="p-1 text-slate-500 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div className="sm:col-span-2">
                            <label className="block font-medium mb-1">Topic Title</label>
                            <input
                              type="text"
                              value={topic.title}
                              onChange={(e) =>
                                updateTopic(selectedModIdx, tIdx, {
                                  title: e.target.value,
                                })
                              }
                              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5"
                            />
                          </div>
                          <div>
                            <label className="block font-medium mb-1">Duration</label>
                            <input
                              type="text"
                              value={topic.duration}
                              placeholder="45 mins"
                              onChange={(e) =>
                                updateTopic(selectedModIdx, tIdx, {
                                  duration: e.target.value,
                                })
                              }
                              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block font-medium mb-1">Summary</label>
                          <textarea
                            rows={2}
                            value={topic.summary}
                            onChange={(e) =>
                              updateTopic(selectedModIdx, tIdx, {
                                summary: e.target.value,
                              })
                            }
                            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5"
                          />
                        </div>

                        {/* Study Notes */}
                        <div className="space-y-2 pt-2 border-t border-slate-200/80 dark:border-slate-800">
                          <div className="flex items-center justify-between">
                            <span className="font-medium inline-flex items-center gap-1">
                              <FileText className="h-3.5 w-3.5 text-indigo-500" /> Study Notes ({topic.studyNotes.length})
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateTopic(selectedModIdx, tIdx, {
                                  studyNotes: [
                                    ...topic.studyNotes,
                                    {
                                      noteId: makeUid('NOTE'),
                                      title: `Note ${topic.studyNotes.length + 1}`,
                                      content: '',
                                    },
                                  ],
                                })
                              }
                              className="text-[11px] font-medium text-indigo-600 hover:underline cursor-pointer"
                            >
                              + Add Note
                            </button>
                          </div>
                          {topic.studyNotes.map((note, nIdx) => (
                            <div key={note.noteId} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-start">
                              <input
                                type="text"
                                placeholder="Note Title"
                                value={note.title}
                                onChange={(e) =>
                                  updateTopic(selectedModIdx, tIdx, {
                                    studyNotes: topic.studyNotes.map((n, j) =>
                                      j === nIdx ? { ...n, title: e.target.value } : n
                                    ),
                                  })
                                }
                                className="sm:col-span-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5"
                              />
                              <input
                                type="text"
                                placeholder="Study note content"
                                value={note.content}
                                onChange={(e) =>
                                  updateTopic(selectedModIdx, tIdx, {
                                    studyNotes: topic.studyNotes.map((n, j) =>
                                      j === nIdx ? { ...n, content: e.target.value } : n
                                    ),
                                  })
                                }
                                className="sm:col-span-7 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  updateTopic(selectedModIdx, tIdx, {
                                    studyNotes: topic.studyNotes.filter((_, j) => j !== nIdx),
                                  })
                                }
                                className="sm:col-span-1 p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>

                        {/* Key Concepts */}
                        <div className="space-y-2 pt-2 border-t border-slate-200/80 dark:border-slate-800">
                          <div className="flex items-center justify-between">
                            <span className="font-medium inline-flex items-center gap-1">
                              <Lightbulb className="h-3.5 w-3.5 text-amber-500" /> Key Concepts ({topic.keyConcepts.length})
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateTopic(selectedModIdx, tIdx, {
                                  keyConcepts: [
                                    ...topic.keyConcepts,
                                    {
                                      conceptId: makeUid('CON'),
                                      title: '',
                                      content: '',
                                    },
                                  ],
                                })
                              }
                              className="text-[11px] font-medium text-indigo-600 hover:underline cursor-pointer"
                            >
                              + Add Concept
                            </button>
                          </div>
                          {topic.keyConcepts.map((kc, kIdx) => (
                            <div key={kc.conceptId} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-start">
                              <input
                                type="text"
                                placeholder="Concept Label (optional)"
                                value={kc.title || ''}
                                onChange={(e) =>
                                  updateTopic(selectedModIdx, tIdx, {
                                    keyConcepts: topic.keyConcepts.map((c, j) =>
                                      j === kIdx ? { ...c, title: e.target.value } : c
                                    ),
                                  })
                                }
                                className="sm:col-span-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5"
                              />
                              <input
                                type="text"
                                placeholder="Key concept explanation"
                                value={kc.content}
                                onChange={(e) =>
                                  updateTopic(selectedModIdx, tIdx, {
                                    keyConcepts: topic.keyConcepts.map((c, j) =>
                                      j === kIdx ? { ...c, content: e.target.value } : c
                                    ),
                                  })
                                }
                                className="sm:col-span-7 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  updateTopic(selectedModIdx, tIdx, {
                                    keyConcepts: topic.keyConcepts.filter((_, j) => j !== kIdx),
                                  })
                                }
                                className="sm:col-span-1 p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>

                        {/* Practical Example */}
                        <div className="space-y-2 pt-2 border-t border-slate-200/80 dark:border-slate-800">
                          <span className="font-medium inline-flex items-center gap-1">
                            <Code2 className="h-3.5 w-3.5 text-emerald-500" /> Practical Example
                          </span>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <input
                              type="text"
                              placeholder="Example Label (e.g. Auth Middleware)"
                              value={topic.practicalExample?.label || ''}
                              onChange={(e) =>
                                updateTopic(selectedModIdx, tIdx, {
                                  practicalExample: {
                                    label: e.target.value,
                                    content: topic.practicalExample?.content || '',
                                  },
                                })
                              }
                              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5"
                            />
                            <textarea
                              rows={2}
                              placeholder="Code snippet or walkthrough..."
                              value={topic.practicalExample?.content || ''}
                              onChange={(e) =>
                                updateTopic(selectedModIdx, tIdx, {
                                  practicalExample: {
                                    label: topic.practicalExample?.label || '',
                                    content: e.target.value,
                                  },
                                })
                              }
                              className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono text-[11px]"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center text-xs text-slate-500">
                Select or add a module on the left to edit topics, study notes, key concepts, and practical examples.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: Final Quiz Editor (10 MCQs) */}
      {activeTab === 'quiz' && (
        <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-semibold text-sm text-slate-900 dark:text-slate-100">
                Final Assessment Quiz Editor ({quiz.length} / 10 Questions)
              </h3>
              <p className="text-slate-500 dark:text-slate-400">
                Courses require 10 MCQ questions with 4 options each, 1 correct answer, and explanation to publish. Pass mark: {quizPassMarks}/10.
              </p>
            </div>
            <div className="flex items-center gap-2">
              {quiz.length < 10 && (
                <>
                  <button
                    type="button"
                    onClick={addQuizQuestion}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Question
                  </button>
                  <button
                    type="button"
                    onClick={fillTenQuizSlots}
                    className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 font-medium text-white hover:bg-indigo-700 cursor-pointer"
                  >
                    Create All 10 Slots
                  </button>
                </>
              )}
            </div>
          </div>

          {quiz.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 dark:border-slate-800 p-8 text-center text-slate-500">
              No quiz questions added yet. Click "Create All 10 Slots" or import quiz JSON to build the final test.
            </div>
          ) : (
            <div className="space-y-4">
              {quiz.map((q, qIdx) => (
                <div
                  key={q.questionId || qIdx}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                      Question {qIdx + 1} ({q.questionId})
                    </span>
                    <button
                      type="button"
                      onClick={() => removeQuizQuestion(qIdx)}
                      className="text-slate-400 hover:text-red-600 p-1 cursor-pointer"
                      title="Remove question"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div>
                    <label className="block font-medium mb-1">Question Prompt</label>
                    <input
                      type="text"
                      value={q.question}
                      onChange={(e) =>
                        updateQuizQuestion(qIdx, { question: e.target.value })
                      }
                      placeholder="Enter question text..."
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {([0, 1, 2, 3] as const).map((optIdx) => (
                      <label
                        key={optIdx}
                        className={`flex items-center gap-2 rounded-lg border px-3 py-2 cursor-pointer ${
                          q.correctIndex === optIdx
                            ? 'border-emerald-400 dark:border-emerald-700 bg-emerald-50/50 dark:bg-emerald-950/20'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'
                        }`}
                      >
                        <input
                          type="radio"
                          name={`correct-${qIdx}`}
                          checked={q.correctIndex === optIdx}
                          onChange={() =>
                            updateQuizQuestion(qIdx, { correctIndex: optIdx })
                          }
                        />
                        <span className="font-mono text-[11px] font-semibold w-4">
                          {String.fromCharCode(65 + optIdx)}.
                        </span>
                        <input
                          type="text"
                          value={q.options[optIdx]}
                          placeholder={`Option ${String.fromCharCode(65 + optIdx)}`}
                          onChange={(e) => {
                            const nextOpts: [string, string, string, string] = [
                              ...q.options,
                            ] as [string, string, string, string];
                            nextOpts[optIdx] = e.target.value;
                            updateQuizQuestion(qIdx, { options: nextOpts });
                          }}
                          className="flex-1 bg-transparent focus:outline-none"
                        />
                      </label>
                    ))}
                  </div>

                  <div>
                    <label className="block font-medium mb-1">Answer Explanation</label>
                    <textarea
                      rows={2}
                      value={q.explanation}
                      onChange={(e) =>
                        updateQuizQuestion(qIdx, { explanation: e.target.value })
                      }
                      placeholder="Explain why the correct answer is right (shown to students after quiz submission)..."
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* JSON Import Modal */}
      <Modal
        open={jsonModalOpen}
        onClose={() => setJsonModalOpen(false)}
        title="Import Course Content / Quiz JSON"
        subtitle="Paste JSON with modules[], quiz[], videoUrl, level, or track to populate the editor"
        maxWidthClass="max-w-2xl"
      >
        <div className="space-y-3 text-xs">
          {jsonError && (
            <div className="rounded-lg border border-red-200 bg-red-50 dark:bg-red-950/30 dark:border-red-900 p-2.5 text-red-700 dark:text-red-300">
              {jsonError}
            </div>
          )}
          <textarea
            rows={12}
            value={jsonDraft}
            onChange={(e) => setJsonDraft(e.target.value)}
            placeholder='{ "modules": [...], "quiz": [...] }'
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 font-mono text-[11px]"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setJsonModalOpen(false)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleImportJson}
              className="rounded-lg bg-indigo-600 px-4 py-1.5 font-medium text-white hover:bg-indigo-700 cursor-pointer"
            >
              Apply JSON to Editor
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
