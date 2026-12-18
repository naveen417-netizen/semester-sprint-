import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  FileUp,
  Loader2,
  Plus,
  Trash2,
} from 'lucide-react';
import type {
  AcademicTarget,
  DayOfWeek,
  ExamItem,
  StudentProfile,
  SubjectDiscipline,
  SubjectItem,
  TimetableSlot,
} from '../types/academic';
import { extractSyllabusFile } from '../lib/api';

interface OnboardingWizardProps {
  initialProfile: StudentProfile;
  initialSubjects: SubjectItem[];
  initialTimetable: TimetableSlot[];
  initialExams: ExamItem[];
  onComplete: (data: {
    profile: StudentProfile;
    subjects: SubjectItem[];
    timetable: TimetableSlot[];
    exams: ExamItem[];
    autoGeneratePlan: boolean;
  }) => Promise<void>;
  onCancel?: () => void;
  onUseDemo: () => Promise<void>;
}

const TARGET_DESCRIPTIONS: Record<AcademicTarget, string> = {
  Pass: 'Focus on essential understanding and balanced examination preparation.',
  Balanced: 'Cover the syllabus with regular practice and revision.',
  'High Performance':
    'Provide comprehensive coverage, deeper learning and advanced practice.',
};

const SUBJECT_COLORS = ['#3157B7', '#5546B8', '#0F766E', '#B45309', '#1D4ED8', '#6D28D9'];
const DAYS: DayOfWeek[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export function OnboardingWizard({
  initialProfile,
  initialSubjects,
  initialTimetable,
  initialExams,
  onComplete,
  onCancel,
  onUseDemo,
}: OnboardingWizardProps) {
  const [step, setStep] = useState(1);
  const [profile, setProfile] = useState<StudentProfile>({
    ...initialProfile,
    name: initialProfile.name || '',
    college: initialProfile.college || '',
    course: initialProfile.course || 'B.Tech',
    branch: initialProfile.branch || '',
    semester: initialProfile.semester || 'Semester 5',
    availableStudyHoursPerDay: initialProfile.availableStudyHoursPerDay || 3,
    preferredStudyTiming: initialProfile.preferredStudyTiming || 'Evening',
    academicTarget: initialProfile.academicTarget || 'Balanced',
  });

  const [subjects, setSubjects] = useState<SubjectItem[]>(
    initialSubjects.length > 0
      ? initialSubjects
      : [
          {
            id: `sub-${Date.now()}`,
            name: 'Object-Oriented Programming',
            code: 'CS301',
            discipline: 'Programming',
            isWeak: false,
            color: SUBJECT_COLORS[0],
            units: [
              {
                id: `u-${Date.now()}`,
                name: 'Unit 1: Core Concepts',
                topics: [
                  {
                    id: `t-${Date.now()}`,
                    name: 'Classes & Objects',
                    difficulty: 'Medium',
                    completed: false,
                    estimatedMinutes: 25,
                  },
                ],
              },
            ],
          },
        ]
  );

  const [timetable, setTimetable] = useState<TimetableSlot[]>(initialTimetable);
  const [exams, setExams] = useState<ExamItem[]>(initialExams);
  const [autoGeneratePlan, setAutoGeneratePlan] = useState(true);

  const [extracting, setExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [extractNotice, setExtractNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const handleSyllabusUpload = async (file: File | undefined) => {
    if (!file) return;
    setExtracting(true);
    setExtractError(null);
    setExtractNotice(null);
    try {
      const result = await extractSyllabusFile(file);
      if (!result.subjects || result.subjects.length === 0) {
        setExtractError('No structured subjects were found in this document. You can add them manually below.');
        return;
      }
      const mapped: SubjectItem[] = result.subjects.map((s, idx) => ({
        id: `sub-ext-${Date.now()}-${idx}`,
        name: s.name,
        code: s.code || `SUB${idx + 1}`,
        discipline: s.discipline || 'Theory',
        isWeak: false,
        color: SUBJECT_COLORS[idx % SUBJECT_COLORS.length],
        units: s.units.map((u, uIdx) => ({
          id: `u-ext-${Date.now()}-${idx}-${uIdx}`,
          name: u.name,
          topics: u.topics.map((t, tIdx) => ({
            id: `t-ext-${Date.now()}-${idx}-${uIdx}-${tIdx}`,
            name: t.name,
            difficulty: t.difficulty || 'Medium',
            completed: false,
            prerequisiteTopicNames: t.prerequisiteTopicNames,
            estimatedMinutes: t.estimatedMinutes || 25,
          })),
        })),
      }));
      setSubjects(mapped);
      setExtractNotice(
        `Extracted ${mapped.length} subject(s) from ${file.name}. Review and edit units or topics before continuing.`
      );
    } catch (err) {
      setExtractError(
        err instanceof Error
          ? err.message
          : 'Automatic syllabus extraction is unavailable. Please enter subjects manually.'
      );
    } finally {
      setExtracting(false);
    }
  };

  const addSubject = () => {
    setSubjects((prev) => [
      ...prev,
      {
        id: `sub-${Date.now()}`,
        name: 'New Subject',
        code: `SUB${prev.length + 1}`,
        discipline: 'Theory',
        isWeak: false,
        color: SUBJECT_COLORS[prev.length % SUBJECT_COLORS.length],
        units: [
          {
            id: `u-${Date.now()}`,
            name: 'Unit 1: Introduction',
            topics: [
              {
                id: `t-${Date.now()}`,
                name: 'Foundations',
                difficulty: 'Medium',
                completed: false,
                estimatedMinutes: 25,
              },
            ],
          },
        ],
      },
    ]);
  };

  const addUnit = (subIdx: number) => {
    setSubjects((prev) =>
      prev.map((s, i) =>
        i === subIdx
          ? {
              ...s,
              units: [
                ...s.units,
                {
                  id: `u-${Date.now()}-${s.units.length}`,
                  name: `Unit ${s.units.length + 1}`,
                  topics: [
                    {
                      id: `t-${Date.now()}`,
                      name: 'Core Topic',
                      difficulty: 'Medium',
                      completed: false,
                      estimatedMinutes: 25,
                    },
                  ],
                },
              ],
            }
          : s
      )
    );
  };

  const addTopic = (subIdx: number, unitIdx: number) => {
    setSubjects((prev) =>
      prev.map((s, i) =>
        i === subIdx
          ? {
              ...s,
              units: s.units.map((u, ui) =>
                ui === unitIdx
                  ? {
                      ...u,
                      topics: [
                        ...u.topics,
                        {
                          id: `t-${Date.now()}-${u.topics.length}`,
                          name: 'New Topic',
                          difficulty: 'Medium',
                          completed: false,
                          estimatedMinutes: 25,
                        },
                      ],
                    }
                  : u
              ),
            }
          : s
      )
    );
  };

  const addTimetableSlot = () => {
    setTimetable((prev) => [
      ...prev,
      {
        id: `tt-${Date.now()}`,
        day: 'Monday',
        startTime: '09:00',
        endTime: '11:00',
        label: subjects[0]?.code ? `${subjects[0].code} Lecture` : 'College Class',
        subjectCode: subjects[0]?.code,
      },
    ]);
  };

  const addExam = () => {
    const first = subjects[0];
    const defaultDate = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
    setExams((prev) => [
      ...prev,
      {
        id: `ex-${Date.now()}`,
        subjectId: first?.id || 'general',
        subjectName: first?.name || 'Subject',
        examType: 'Mid-Semester Exam',
        date: defaultDate,
        syllabusScope: 'Units 1 & 2',
      },
    ]);
  };

  const handleFinish = async () => {
    if (!profile.name.trim()) {
      setFormError('Please enter your name in Step 1.');
      setStep(1);
      return;
    }
    if (subjects.length === 0) {
      setFormError('Please add at least one subject in Step 2.');
      setStep(2);
      return;
    }
    setFormError(null);
    setSaving(true);
    try {
      await onComplete({
        profile: { ...profile, onboardingCompleted: true, isDemoData: false },
        subjects,
        timetable,
        exams,
        autoGeneratePlan,
      });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save setup.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] dark:bg-[#0B1120] text-[#172554] dark:text-slate-100 py-8 px-4 sm:px-6">
      <div className="max-w-4xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <p className="text-xs font-medium text-[#5546B8] dark:text-[#A5B4FC]">
              Semester Sprint Setup · Step {step} of 4
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#172554] dark:text-white mt-1">
              Set up your semester workspace
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onUseDemo}
              className="px-3.5 py-2 text-xs font-semibold text-[#5546B8] dark:text-[#C4B5FD] bg-[#EAE7FF]/60 dark:bg-[#5546B8]/20 rounded-lg hover:bg-[#EAE7FF] transition-colors whitespace-nowrap"
            >
              Load Sample Demo Data
            </button>
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="px-3.5 py-2 text-xs font-medium text-[#172554]/70 dark:text-slate-300 hover:text-[#172554] dark:hover:text-white"
              >
                Back
              </button>
            )}
          </div>
        </div>

        {/* Step Indicator */}
        <div className="grid grid-cols-4 gap-2 mb-6">
          {[
            { num: 1, label: 'Student & Target' },
            { num: 2, label: 'Subjects & Syllabus' },
            { num: 3, label: 'Timetable & Exams' },
            { num: 4, label: 'Study Capacity' },
          ].map((item) => (
            <button
              key={item.num}
              type="button"
              onClick={() => setStep(item.num)}
              className={`p-3 rounded-lg border text-left transition-colors ${
                step === item.num
                  ? 'bg-white dark:bg-slate-900 border-[#3157B7] text-[#172554] dark:text-white'
                  : step > item.num
                    ? 'bg-[#D9F0EC]/50 dark:bg-teal-950/40 border-[#0F766E]/25 text-[#172554] dark:text-slate-200'
                    : 'bg-white/60 dark:bg-slate-900/40 border-[#172554]/10 dark:border-slate-800 text-[#172554]/60 dark:text-slate-400'
              }`}
            >
              <div className="text-xs font-mono-tabular font-semibold">0{item.num}</div>
              <div className="text-xs font-semibold truncate mt-0.5">{item.label}</div>
            </button>
          ))}
        </div>

        {formError && (
          <div className="mb-5 p-3.5 rounded-lg bg-[#FEE2E2] text-[#991B1B] border border-[#B91C1C]/20 text-sm">
            {formError}
          </div>
        )}

        <div className="bg-white dark:bg-slate-900 border border-[#172554]/10 dark:border-slate-800 rounded-xl p-6 sm:p-8">
          {/* STEP 1 */}
          {step === 1 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-bold text-[#172554] dark:text-white">
                  Academic Profile & Target
                </h2>
                <p className="text-sm text-[#172554]/65 dark:text-slate-400 mt-1">
                  Tell us about your current semester so your dashboard and study plan fit your goals.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block">
                  <span className="text-xs font-semibold text-[#172554] dark:text-slate-200">
                    Student Name *
                  </span>
                  <input
                    type="text"
                    value={profile.name}
                    onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                    placeholder="e.g., Aarav Sharma"
                    className="mt-1.5 w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#172554]/15 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800 focus:outline-none focus:border-[#3157B7]"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-semibold text-[#172554] dark:text-slate-200">
                    College / University
                  </span>
                  <input
                    type="text"
                    value={profile.college}
                    onChange={(e) => setProfile({ ...profile, college: e.target.value })}
                    placeholder="e.g., National Institute of Engineering"
                    className="mt-1.5 w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#172554]/15 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800 focus:outline-none focus:border-[#3157B7]"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-semibold text-[#172554] dark:text-slate-200">
                    Course
                  </span>
                  <input
                    type="text"
                    value={profile.course}
                    onChange={(e) => setProfile({ ...profile, course: e.target.value })}
                    placeholder="e.g., B.Tech / B.Sc / BBA"
                    className="mt-1.5 w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#172554]/15 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800 focus:outline-none focus:border-[#3157B7]"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-semibold text-[#172554] dark:text-slate-200">
                    Branch / Major
                  </span>
                  <input
                    type="text"
                    value={profile.branch}
                    onChange={(e) => setProfile({ ...profile, branch: e.target.value })}
                    placeholder="e.g., Computer Science"
                    className="mt-1.5 w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#172554]/15 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800 focus:outline-none focus:border-[#3157B7]"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-semibold text-[#172554] dark:text-slate-200">
                    Current Semester
                  </span>
                  <input
                    type="text"
                    value={profile.semester}
                    onChange={(e) => setProfile({ ...profile, semester: e.target.value })}
                    placeholder="e.g., Semester 5"
                    className="mt-1.5 w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#172554]/15 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800 focus:outline-none focus:border-[#3157B7]"
                  />
                </label>
              </div>

              <div>
                <span className="block text-xs font-semibold text-[#172554] dark:text-slate-200 mb-2.5">
                  Academic Target
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {(['Pass', 'Balanced', 'High Performance'] as AcademicTarget[]).map((target) => {
                    const active = profile.academicTarget === target;
                    return (
                      <button
                        key={target}
                        type="button"
                        onClick={() => setProfile({ ...profile, academicTarget: target })}
                        className={`p-4 rounded-xl border text-left transition-colors ${
                          active
                            ? 'bg-[#EAE7FF]/60 dark:bg-[#5546B8]/25 border-[#3157B7] text-[#172554] dark:text-white'
                            : 'bg-[#FAF9F6] dark:bg-slate-800/60 border-[#172554]/10 dark:border-slate-700 text-[#172554]/80 dark:text-slate-300'
                        }`}
                      >
                        <div className="text-sm font-bold">{target}</div>
                        <p className="text-xs mt-1 leading-relaxed opacity-80">
                          {TARGET_DESCRIPTIONS[target]}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* STEP 2 */}
          {step === 2 && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold text-[#172554] dark:text-white">
                    Subjects, Units & Topics
                  </h2>
                  <p className="text-sm text-[#172554]/65 dark:text-slate-400 mt-1">
                    Upload a syllabus PDF/DOCX/TXT for AI extraction, or enter and edit subjects manually.
                  </p>
                </div>
                <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#EAE7FF] dark:bg-[#5546B8]/30 text-[#172554] dark:text-white text-xs font-semibold cursor-pointer hover:bg-[#ded9ff] transition-colors shrink-0">
                  {extracting ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <FileUp className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>{extracting ? 'Extracting Syllabus...' : 'Upload Syllabus PDF'}</span>
                  <input
                    type="file"
                    accept=".pdf,.docx,.txt,.jpg,.jpeg,.png"
                    className="hidden"
                    disabled={extracting}
                    onChange={(e) => handleSyllabusUpload(e.target.files?.[0])}
                  />
                </label>
              </div>

              {extractNotice && (
                <div className="p-3.5 rounded-lg bg-[#D9F0EC] text-[#0F766E] text-sm">
                  {extractNotice}
                </div>
              )}
              {extractError && (
                <div className="p-3.5 rounded-lg bg-[#F4E5C5] text-[#92400E] text-sm">
                  {extractError}
                </div>
              )}

              <div className="space-y-4">
                {subjects.map((sub, subIdx) => (
                  <div
                    key={sub.id}
                    className="p-4 rounded-xl border border-[#172554]/12 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800/50 space-y-3"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                      <input
                        type="text"
                        value={sub.code}
                        onChange={(e) =>
                          setSubjects((prev) =>
                            prev.map((s, i) => (i === subIdx ? { ...s, code: e.target.value } : s))
                          )
                        }
                        placeholder="Code"
                        className="sm:col-span-2 px-3 py-2 text-xs font-mono-tabular rounded-lg border border-[#172554]/15 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                      <input
                        type="text"
                        value={sub.name}
                        onChange={(e) =>
                          setSubjects((prev) =>
                            prev.map((s, i) => (i === subIdx ? { ...s, name: e.target.value } : s))
                          )
                        }
                        placeholder="Subject name"
                        className="sm:col-span-4 px-3 py-2 text-sm font-semibold rounded-lg border border-[#172554]/15 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                      <select
                        value={sub.discipline}
                        onChange={(e) =>
                          setSubjects((prev) =>
                            prev.map((s, i) =>
                              i === subIdx
                                ? { ...s, discipline: e.target.value as SubjectDiscipline }
                                : s
                            )
                          )
                        }
                        className="sm:col-span-3 px-3 py-2 text-xs rounded-lg border border-[#172554]/15 dark:border-slate-700 bg-white dark:bg-slate-900"
                      >
                        <option value="Programming">Programming</option>
                        <option value="Mathematics">Mathematics</option>
                        <option value="Theory">Theory</option>
                        <option value="Science">Science</option>
                      </select>
                      <label className="sm:col-span-2 flex items-center gap-2 text-xs font-medium cursor-pointer">
                        <input
                          type="checkbox"
                          checked={sub.isWeak}
                          onChange={(e) =>
                            setSubjects((prev) =>
                              prev.map((s, i) =>
                                i === subIdx ? { ...s, isWeak: e.target.checked } : s
                              )
                            )
                          }
                          className="rounded border-[#172554]/30"
                        />
                        <span>Weak subject</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setSubjects((prev) => prev.filter((_, i) => i !== subIdx))}
                        aria-label="Remove subject"
                        className="sm:col-span-1 p-2 text-[#B91C1C] hover:bg-[#FEE2E2] rounded-lg justify-self-end"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Units */}
                    <div className="space-y-2.5 pl-2 border-l border-[#172554]/10 dark:border-slate-700">
                      {sub.units.map((unit, uIdx) => (
                        <div key={unit.id} className="space-y-2">
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={unit.name}
                              onChange={(e) =>
                                setSubjects((prev) =>
                                  prev.map((s, si) =>
                                    si === subIdx
                                      ? {
                                          ...s,
                                          units: s.units.map((u, ui) =>
                                            ui === uIdx ? { ...u, name: e.target.value } : u
                                          ),
                                        }
                                      : s
                                  )
                                )
                              }
                              className="flex-1 px-3 py-1.5 text-xs font-semibold rounded-md border border-[#172554]/10 dark:border-slate-700 bg-white dark:bg-slate-900"
                            />
                            <button
                              type="button"
                              onClick={() => addTopic(subIdx, uIdx)}
                              className="px-2.5 py-1.5 text-xs font-medium text-[#3157B7] hover:bg-[#EAE7FF]/50 rounded-md whitespace-nowrap"
                            >
                              + Topic
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pl-3">
                            {unit.topics.map((topic, tIdx) => (
                              <div key={topic.id} className="flex items-center gap-1.5">
                                <input
                                  type="text"
                                  value={topic.name}
                                  onChange={(e) =>
                                    setSubjects((prev) =>
                                      prev.map((s, si) =>
                                        si === subIdx
                                          ? {
                                              ...s,
                                              units: s.units.map((u, ui) =>
                                                ui === uIdx
                                                  ? {
                                                      ...u,
                                                      topics: u.topics.map((t, ti) =>
                                                        ti === tIdx ? { ...t, name: e.target.value } : t
                                                      ),
                                                    }
                                                  : u
                                              ),
                                            }
                                          : s
                                      )
                                    )
                                  }
                                  className="flex-1 px-2.5 py-1.5 text-xs rounded-md border border-[#172554]/10 dark:border-slate-700 bg-white dark:bg-slate-900"
                                />
                                <select
                                  value={topic.difficulty}
                                  onChange={(e) =>
                                    setSubjects((prev) =>
                                      prev.map((s, si) =>
                                        si === subIdx
                                          ? {
                                              ...s,
                                              units: s.units.map((u, ui) =>
                                                ui === uIdx
                                                  ? {
                                                      ...u,
                                                      topics: u.topics.map((t, ti) =>
                                                        ti === tIdx
                                                          ? {
                                                              ...t,
                                                              difficulty: e.target.value as
                                                                | 'Easy'
                                                                | 'Medium'
                                                                | 'Hard',
                                                            }
                                                          : t
                                                      ),
                                                    }
                                                  : u
                                              ),
                                            }
                                          : s
                                      )
                                    )
                                  }
                                  className="px-2 py-1.5 text-xs rounded-md border border-[#172554]/10 dark:border-slate-700 bg-white dark:bg-slate-900"
                                >
                                  <option value="Easy">Easy</option>
                                  <option value="Medium">Medium</option>
                                  <option value="Hard">Hard</option>
                                </select>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}

                      <button
                        type="button"
                        onClick={() => addUnit(subIdx)}
                        className="text-xs font-semibold text-[#5546B8] dark:text-[#C4B5FD] hover:underline"
                      >
                        + Add Unit to {sub.code || sub.name}
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={addSubject}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold border border-[#172554]/15 dark:border-slate-700 rounded-lg hover:border-[#3157B7]"
              >
                <Plus className="w-4 h-4" />
                <span>Add Another Subject</span>
              </button>
            </div>
          )}

          {/* STEP 3 */}
          {step === 3 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-bold text-[#172554] dark:text-white">
                  College Timetable & Examination Dates
                </h2>
                <p className="text-sm text-[#172554]/65 dark:text-slate-400 mt-1">
                  Study sessions are never scheduled during your college lectures or labs.
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-bold">College Classes & Labs</h3>
                  <button
                    type="button"
                    onClick={addTimetableSlot}
                    className="px-3 py-1.5 text-xs font-semibold text-[#3157B7] bg-[#EAE7FF]/60 rounded-lg"
                  >
                    + Add Class Slot
                  </button>
                </div>
                {timetable.length === 0 ? (
                  <p className="text-xs text-[#172554]/60 dark:text-slate-400 py-3">
                    No college class blocks added yet. Add slots to avoid scheduling conflicts.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {timetable.map((slot, idx) => (
                      <div key={slot.id} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                        <select
                          value={slot.day}
                          onChange={(e) =>
                            setTimetable((prev) =>
                              prev.map((t, i) =>
                                i === idx ? { ...t, day: e.target.value as DayOfWeek } : t
                              )
                            )
                          }
                          className="sm:col-span-3 px-2.5 py-2 text-xs rounded-lg border border-[#172554]/15 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800"
                        >
                          {DAYS.map((d) => (
                            <option key={d} value={d}>
                              {d}
                            </option>
                          ))}
                        </select>
                        <input
                          type="time"
                          value={slot.startTime}
                          onChange={(e) =>
                            setTimetable((prev) =>
                              prev.map((t, i) =>
                                i === idx ? { ...t, startTime: e.target.value } : t
                              )
                            )
                          }
                          className="sm:col-span-2 px-2.5 py-2 text-xs font-mono-tabular rounded-lg border border-[#172554]/15 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800"
                        />
                        <input
                          type="time"
                          value={slot.endTime}
                          onChange={(e) =>
                            setTimetable((prev) =>
                              prev.map((t, i) =>
                                i === idx ? { ...t, endTime: e.target.value } : t
                              )
                            )
                          }
                          className="sm:col-span-2 px-2.5 py-2 text-xs font-mono-tabular rounded-lg border border-[#172554]/15 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800"
                        />
                        <input
                          type="text"
                          value={slot.label}
                          onChange={(e) =>
                            setTimetable((prev) =>
                              prev.map((t, i) => (i === idx ? { ...t, label: e.target.value } : t))
                            )
                          }
                          placeholder="Lecture / Lab"
                          className="sm:col-span-4 px-3 py-2 text-xs rounded-lg border border-[#172554]/15 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800"
                        />
                        <button
                          type="button"
                          onClick={() => setTimetable((prev) => prev.filter((_, i) => i !== idx))}
                          className="sm:col-span-1 p-2 text-[#B91C1C]"
                          aria-label="Delete timetable slot"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-[#172554]/10 dark:border-slate-800">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-bold">Examination Dates</h3>
                  <button
                    type="button"
                    onClick={addExam}
                    className="px-3 py-1.5 text-xs font-semibold text-[#3157B7] bg-[#EAE7FF]/60 rounded-lg"
                  >
                    + Add Examination
                  </button>
                </div>
                {exams.length === 0 ? (
                  <p className="text-xs text-[#172554]/60 dark:text-slate-400 py-3">
                    No exams added yet. Add exam dates so the planner prioritizes revision automatically.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {exams.map((ex, idx) => (
                      <div key={ex.id} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                        <select
                          value={ex.subjectId}
                          onChange={(e) => {
                            const sub = subjects.find((s) => s.id === e.target.value);
                            setExams((prev) =>
                              prev.map((x, i) =>
                                i === idx
                                  ? {
                                      ...x,
                                      subjectId: e.target.value,
                                      subjectName: sub?.name || x.subjectName,
                                    }
                                  : x
                              )
                            );
                          }}
                          className="sm:col-span-4 px-2.5 py-2 text-xs rounded-lg border border-[#172554]/15 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800"
                        >
                          {subjects.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={ex.examType}
                          onChange={(e) =>
                            setExams((prev) =>
                              prev.map((x, i) =>
                                i === idx ? { ...x, examType: e.target.value } : x
                              )
                            )
                          }
                          placeholder="Mid-Sem / End-Sem"
                          className="sm:col-span-3 px-2.5 py-2 text-xs rounded-lg border border-[#172554]/15 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800"
                        />
                        <input
                          type="date"
                          value={ex.date}
                          onChange={(e) =>
                            setExams((prev) =>
                              prev.map((x, i) => (i === idx ? { ...x, date: e.target.value } : x))
                            )
                          }
                          className="sm:col-span-4 px-2.5 py-2 text-xs font-mono-tabular rounded-lg border border-[#172554]/15 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800"
                        />
                        <button
                          type="button"
                          onClick={() => setExams((prev) => prev.filter((_, i) => i !== idx))}
                          className="sm:col-span-1 p-2 text-[#B91C1C]"
                          aria-label="Delete exam"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP 4 */}
          {step === 4 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-bold text-[#172554] dark:text-white">
                  Study Capacity & Schedule Generation
                </h2>
                <p className="text-sm text-[#172554]/65 dark:text-slate-400 mt-1">
                  Set your daily study availability. You can edit any of these settings later.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block">
                  <span className="text-xs font-semibold">Available Study Hours per Day</span>
                  <input
                    type="number"
                    min={0.5}
                    max={12}
                    step={0.5}
                    value={profile.availableStudyHoursPerDay}
                    onChange={(e) =>
                      setProfile({
                        ...profile,
                        availableStudyHoursPerDay: Number(e.target.value) || 2,
                      })
                    }
                    className="mt-1.5 w-full px-3.5 py-2.5 text-sm font-mono-tabular rounded-lg border border-[#172554]/15 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-semibold">Preferred Study Timing</span>
                  <select
                    value={profile.preferredStudyTiming}
                    onChange={(e) =>
                      setProfile({
                        ...profile,
                        preferredStudyTiming: e.target.value as StudentProfile['preferredStudyTiming'],
                      })
                    }
                    className="mt-1.5 w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#172554]/15 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800"
                  >
                    <option value="Early Morning">Early Morning (06:00 – 09:00)</option>
                    <option value="Afternoon">Afternoon (13:00 – 17:00)</option>
                    <option value="Evening">Evening (17:00 – 21:00)</option>
                    <option value="Late Night">Late Night (20:30 – 23:30)</option>
                  </select>
                </label>
              </div>

              <div className="p-4 rounded-xl bg-[#FAF9F6] dark:bg-slate-800/60 border border-[#172554]/10 dark:border-slate-700">
                <div className="text-xs font-semibold text-[#5546B8] dark:text-[#C4B5FD] mb-2">
                  Setup Summary
                </div>
                <div className="text-sm text-[#172554] dark:text-slate-200 space-y-1">
                  <p>
                    <span className="font-semibold">{profile.name || 'Student'}</span> · {profile.course} {profile.branch} ({profile.semester})
                  </p>
                  <p className="text-xs text-[#172554]/70 dark:text-slate-400">
                    {subjects.length} subjects · {timetable.length} college class blocks · {exams.length} examinations · Target: {profile.academicTarget}
                  </p>
                </div>
              </div>

              <label className="flex items-center gap-3 p-4 rounded-xl border border-[#3157B7]/30 bg-[#EAE7FF]/35 dark:bg-[#5546B8]/15 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoGeneratePlan}
                  onChange={(e) => setAutoGeneratePlan(e.target.checked)}
                  className="w-4 h-4 rounded border-[#3157B7]"
                />
                <div>
                  <div className="text-sm font-bold text-[#172554] dark:text-white">
                    Generate personalized AI weekly study timetable right away
                  </div>
                  <div className="text-xs text-[#172554]/70 dark:text-slate-300">
                    Uses your college timetable, weak subjects, prerequisites, and exam dates with 20–30 minute focused blocks.
                  </div>
                </div>
              </label>
            </div>
          )}

          {/* Footer Buttons */}
          <div className="mt-8 pt-5 border-t border-[#172554]/10 dark:border-slate-800 flex items-center justify-between">
            <button
              type="button"
              disabled={step === 1}
              onClick={() => setStep((s) => Math.max(1, s - 1))}
              className="px-4 py-2 text-sm font-semibold rounded-lg border border-[#172554]/15 dark:border-slate-700 disabled:opacity-40 inline-flex items-center gap-2"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Previous</span>
            </button>

            {step < 4 ? (
              <button
                type="button"
                onClick={() => setStep((s) => Math.min(4, s + 1))}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-[#3157B7] hover:bg-[#172554] rounded-lg inline-flex items-center gap-2"
              >
                <span>Continue</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={saving}
                onClick={handleFinish}
                className="px-6 py-2.5 text-sm font-semibold text-white bg-[#172554] hover:bg-[#3157B7] rounded-lg inline-flex items-center gap-2 disabled:opacity-60"
              >
                {saving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Check className="w-4 h-4" />
                )}
                <span>{saving ? 'Building Workspace...' : 'Complete Setup'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
