import { useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Calendar,
  CheckCircle2,
  Download,
  Edit3,
  List,
  Loader2,
  Plus,
  Printer,
  RefreshCw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  DayOfWeek,
  SessionKind,
  SessionPriority,
  StudySession,
  WorkspaceState,
} from '../types/academic';
import { downloadWeeklyScheduleCsv, printCurrentView } from '../lib/exports';

interface StudyPlannerViewProps {
  workspace: WorkspaceState;
  onSaveSessions: (sessions: StudySession[]) => Promise<void>;
  onGenerateAiPlan: () => Promise<void>;
  onOpenRescue: () => void;
  onStartLearning: (session: StudySession) => void;
  externalCreateTrigger?: number;
}

const DAYS: DayOfWeek[] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

export function StudyPlannerView({
  workspace,
  onSaveSessions,
  onGenerateAiPlan,
  onOpenRescue,
  onStartLearning,
}: StudyPlannerViewProps) {
  const [viewMode, setViewMode] = useState<'weekly' | 'daily'>('weekly');
  const [selectedDay, setSelectedDay] = useState<DayOfWeek>('Monday');
  const [generating, setGenerating] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [draggedSessionId, setDraggedSessionId] = useState<string | null>(null);

  // Add / Edit modal state
  const [editingSession, setEditingSession] = useState<StudySession | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  const openNewSession = (day: DayOfWeek = 'Monday') => {
    const firstSub = workspace.subjects[0];
    const firstUnit = firstSub?.units[0];
    const firstTopic = firstUnit?.topics[0];
    setIsCreating(true);
    setEditingSession({
      id: `ses-${Date.now()}`,
      day,
      date: new Date().toISOString().slice(0, 10),
      startTime: '17:00',
      durationMinutes: 25,
      subjectId: firstSub?.id || 'general',
      subjectName: firstSub?.name || 'General',
      unitName: firstUnit?.name || 'Unit 1',
      topicName: firstTopic?.name || 'Study Topic',
      priority: 'Medium',
      status: 'pending',
      kind: 'study',
    });
  };

  const handleSaveModal = async () => {
    if (!editingSession) return;
    if (isCreating) {
      await onSaveSessions([...workspace.sessions, editingSession]);
    } else {
      await onSaveSessions(
        workspace.sessions.map((s) => (s.id === editingSession.id ? editingSession : s))
      );
    }
    setEditingSession(null);
    setIsCreating(false);
  };

  const handleDeleteSession = async (id: string) => {
    await onSaveSessions(workspace.sessions.filter((s) => s.id !== id));
  };

  const handleStatusChange = async (id: string, status: StudySession['status']) => {
    await onSaveSessions(
      workspace.sessions.map((s) => (s.id === id ? { ...s, status } : s))
    );
  };

  const handleDropOnDay = async (targetDay: DayOfWeek) => {
    if (!draggedSessionId) return;
    const updated = workspace.sessions.map((s) =>
      s.id === draggedSessionId ? { ...s, day: targetDay } : s
    );
    setDraggedSessionId(null);
    await onSaveSessions(updated);
  };

  const handleAiGenerate = async () => {
    setGenerating(true);
    setAiError(null);
    try {
      await onGenerateAiPlan();
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Failed to generate AI plan.');
    } finally {
      setGenerating(false);
    }
  };

  const missedCount = workspace.sessions.filter((s) => s.status === 'missed').length;

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white dark:bg-slate-900 border border-[#172554]/10 dark:border-slate-800 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 no-print">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center p-1 rounded-lg bg-[#FAF9F6] dark:bg-slate-800 border border-[#172554]/10 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setViewMode('weekly')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md inline-flex items-center gap-1.5 transition-colors ${
                viewMode === 'weekly'
                  ? 'bg-white dark:bg-slate-900 text-[#172554] dark:text-white shadow-xs'
                  : 'text-[#172554]/65 dark:text-slate-400'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Weekly Calendar</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('daily')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md inline-flex items-center gap-1.5 transition-colors ${
                viewMode === 'daily'
                  ? 'bg-white dark:bg-slate-900 text-[#172554] dark:text-white shadow-xs'
                  : 'text-[#172554]/65 dark:text-slate-400'
              }`}
            >
              <List className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Daily Schedule</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => openNewSession('Monday')}
            className="px-3.5 py-2 text-xs font-semibold text-[#172554] dark:text-slate-100 bg-[#FAF9F6] dark:bg-slate-800 border border-[#172554]/15 dark:border-slate-700 hover:border-[#3157B7] rounded-lg inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Add Session</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={generating}
            onClick={handleAiGenerate}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#3157B7] hover:bg-[#172554] rounded-lg inline-flex items-center gap-1.5 disabled:opacity-60"
          >
            {generating ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            <span>{generating ? 'Generating Plan...' : 'Generate AI Weekly Plan'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenRescue}
            className="px-4 py-2 text-xs font-bold text-white bg-[#5546B8] hover:bg-[#172554] rounded-lg inline-flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>RESCUE{missedCount > 0 ? ` (${missedCount})` : ''}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              downloadWeeklyScheduleCsv(workspace.sessions, workspace.profile.semester)
            }
            className="px-3 py-2 text-xs font-semibold text-[#172554] dark:text-slate-200 border border-[#172554]/15 dark:border-slate-700 rounded-lg inline-flex items-center gap-1.5 hover:border-[#3157B7]"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={printCurrentView}
            className="px-3 py-2 text-xs font-semibold text-[#172554] dark:text-slate-200 border border-[#172554]/15 dark:border-slate-700 rounded-lg inline-flex items-center gap-1.5 hover:border-[#3157B7]"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Print</span>
          </button>
        </div>
      </div>

      {aiError && (
        <div className="p-4 rounded-xl bg-[#FEE2E2] text-[#991B1B] text-sm border border-[#B91C1C]/20">
          {aiError}
        </div>
      )}

      {/* WEEKLY CALENDAR VIEW */}
      {viewMode === 'weekly' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-7 gap-3">
          {DAYS.map((day) => {
            const dayClasses = workspace.timetable.filter((t) => t.day === day);
            const daySessions = workspace.sessions
              .filter((s) => s.day === day)
              .sort((a, b) => a.startTime.localeCompare(b.startTime));

            return (
              <div
                key={day}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => handleDropOnDay(day)}
                className="bg-white dark:bg-slate-900 border border-[#172554]/10 dark:border-slate-800 rounded-xl p-3 flex flex-col min-h-[320px]"
              >
                <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-[#172554]/10 dark:border-slate-800">
                  <span className="text-xs font-bold text-[#172554] dark:text-white">{day}</span>
                  <button
                    type="button"
                    onClick={() => openNewSession(day)}
                    aria-label={`Add session on ${day}`}
                    className="p-1 text-[#3157B7] hover:bg-[#EAE7FF]/60 rounded no-print"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* College Classes */}
                {dayClasses.map((cls) => (
                  <div
                    key={cls.id}
                    className="mb-2 p-2 rounded-lg bg-[#FAF9F6] dark:bg-slate-800/70 border border-[#172554]/8 dark:border-slate-700 text-[11px]"
                  >
                    <div className="font-mono-tabular text-[#172554]/60 dark:text-slate-400">
                      {cls.startTime}–{cls.endTime}
                    </div>
                    <div className="font-semibold text-[#172554]/80 dark:text-slate-200 truncate">
                      {cls.label}
                    </div>
                  </div>
                ))}

                {/* Study Sessions */}
                <div className="space-y-2 flex-1">
                  {daySessions.length === 0 ? (
                    <div className="text-[11px] text-[#172554]/45 dark:text-slate-500 py-4 text-center">
                      Drag or add session
                    </div>
                  ) : (
                    daySessions.map((ses) => (
                      <div
                        key={ses.id}
                        draggable
                        onDragStart={() => setDraggedSessionId(ses.id)}
                        className={`p-2.5 rounded-lg border text-xs cursor-grab active:cursor-grabbing transition-colors ${
                          ses.status === 'completed'
                            ? 'bg-[#DCFCE7]/50 dark:bg-emerald-950/30 border-[#15803D]/25'
                            : ses.status === 'missed'
                              ? 'bg-[#FEE2E2]/55 dark:bg-red-950/30 border-[#B91C1C]/30'
                              : ses.kind === 'buffer' || ses.kind === 'revision'
                                ? 'bg-[#D9F0EC]/45 dark:bg-teal-950/25 border-[#0F766E]/20'
                                : 'bg-[#EAE7FF]/40 dark:bg-[#5546B8]/15 border-[#5546B8]/20'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 text-[11px] text-[#172554]/70 dark:text-slate-300">
                          <span className="font-mono-tabular font-semibold">
                            {ses.startTime} · {ses.durationMinutes}m
                          </span>
                          <span className="font-semibold">
                            {ses.status === 'completed'
                              ? 'Done'
                              : ses.status === 'missed'
                                ? 'Missed'
                                : ses.priority}
                          </span>
                        </div>

                        <div className="font-bold text-[#172554] dark:text-white mt-1 leading-snug">
                          {ses.topicName}
                        </div>
                        <div className="text-[11px] text-[#172554]/70 dark:text-slate-400 truncate mt-0.5">
                          {ses.subjectName}
                        </div>

                        <div className="flex items-center justify-between gap-1 mt-2 pt-2 border-t border-[#172554]/8 dark:border-slate-700 no-print">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                handleStatusChange(
                                  ses.id,
                                  ses.status === 'completed' ? 'pending' : 'completed'
                                )
                              }
                              title="Toggle Complete"
                              className="p-1 rounded hover:bg-white dark:hover:bg-slate-800 text-[#15803D] dark:text-emerald-400"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleStatusChange(ses.id, 'missed')}
                              title="Mark as Missed"
                              className="p-1 rounded hover:bg-white dark:hover:bg-slate-800 text-[#B91C1C] dark:text-red-400"
                            >
                              <AlertCircle className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onStartLearning(ses)}
                              title="Start Learning with AI"
                              className="p-1 rounded hover:bg-white dark:hover:bg-slate-800 text-[#3157B7] dark:text-blue-400"
                            >
                              <BookOpen className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setIsCreating(false);
                                setEditingSession(ses);
                              }}
                              title="Edit session"
                              className="p-1 rounded hover:bg-white dark:hover:bg-slate-800 text-[#172554]/70 dark:text-slate-300"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteSession(ses.id)}
                              title="Delete session"
                              className="p-1 rounded hover:bg-white dark:hover:bg-slate-800 text-[#B91C1C]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* DAILY SCHEDULE VIEW */}
      {viewMode === 'daily' && (
        <div className="bg-white dark:bg-slate-900 border border-[#172554]/10 dark:border-slate-800 rounded-xl p-5">
          <div className="flex flex-wrap items-center gap-2 mb-5 no-print">
            {DAYS.map((day) => (
              <button
                key={day}
                type="button"
                onClick={() => setSelectedDay(day)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                  selectedDay === day
                    ? 'bg-[#172554] text-white'
                    : 'bg-[#FAF9F6] dark:bg-slate-800 text-[#172554]/75 dark:text-slate-300'
                }`}
              >
                {day}
              </button>
            ))}
          </div>

          <h3 className="text-base font-bold mb-3">{selectedDay} Chronological Schedule</h3>

          {(() => {
            const list = workspace.sessions
              .filter((s) => s.day === selectedDay)
              .sort((a, b) => a.startTime.localeCompare(b.startTime));
            if (list.length === 0) {
              return (
                <div className="py-10 text-center text-sm text-[#172554]/60 dark:text-slate-400">
                  No study sessions planned for {selectedDay}.
                </div>
              );
            }
            return (
              <div className="divide-y divide-[#172554]/8 dark:divide-slate-800">
                {list.map((s) => (
                  <div
                    key={s.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2 text-xs text-[#172554]/65 dark:text-slate-400">
                        <span className="font-mono-tabular font-bold text-[#172554] dark:text-white">
                          {s.startTime}
                        </span>
                        <span>·</span>
                        <span className="font-mono-tabular">{s.durationMinutes} min</span>
                        <span>·</span>
                        <span>{s.kind}</span>
                        <span>·</span>
                        <span>Priority: {s.priority}</span>
                        <span>·</span>
                        <span className="font-semibold capitalize">{s.status}</span>
                      </div>
                      <div className="text-sm font-bold text-[#172554] dark:text-white mt-0.5">
                        {s.topicName}
                      </div>
                      <div className="text-xs text-[#172554]/70 dark:text-slate-400">
                        {s.subjectName} · {s.unitName}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 no-print">
                      <button
                        type="button"
                        onClick={() => onStartLearning(s)}
                        className="px-3 py-1.5 text-xs font-semibold bg-[#EAE7FF]/70 dark:bg-[#5546B8]/30 text-[#172554] dark:text-white rounded-lg"
                      >
                        Learn Topic
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleStatusChange(
                            s.id,
                            s.status === 'completed' ? 'pending' : 'completed'
                          )
                        }
                        className="px-3 py-1.5 text-xs font-semibold bg-[#DCFCE7] text-[#15803D] rounded-lg"
                      >
                        {s.status === 'completed' ? 'Reopen' : 'Complete'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStatusChange(s.id, 'missed')}
                        className="px-3 py-1.5 text-xs font-semibold bg-[#FEE2E2] text-[#991B1B] rounded-lg"
                      >
                        Missed
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            );
          })()}
        </div>
      )}

      {/* Add / Edit Session Modal */}
      {editingSession && (
        <div
          className="fixed inset-0 z-50 bg-[#172554]/45 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white dark:bg-slate-900 border border-[#172554]/15 dark:border-slate-700 rounded-xl max-w-lg w-full p-6 space-y-4">
            <h3 className="text-lg font-bold text-[#172554] dark:text-white">
              {isCreating ? 'Create Study Session' : 'Edit Study Session'}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block">
                <span className="text-xs font-semibold">Subject</span>
                <select
                  value={editingSession.subjectId}
                  onChange={(e) => {
                    const sub = workspace.subjects.find((s) => s.id === e.target.value);
                    setEditingSession({
                      ...editingSession,
                      subjectId: e.target.value,
                      subjectName: sub?.name || editingSession.subjectName,
                    });
                  }}
                  className="mt-1 w-full px-3 py-2 text-xs rounded-lg border border-[#172554]/15 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800"
                >
                  {workspace.subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-semibold">Day</span>
                <select
                  value={editingSession.day}
                  onChange={(e) =>
                    setEditingSession({
                      ...editingSession,
                      day: e.target.value as DayOfWeek,
                    })
                  }
                  className="mt-1 w-full px-3 py-2 text-xs rounded-lg border border-[#172554]/15 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800"
                >
                  {DAYS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block sm:col-span-2">
                <span className="text-xs font-semibold">Unit</span>
                <input
                  type="text"
                  value={editingSession.unitName}
                  onChange={(e) =>
                    setEditingSession({ ...editingSession, unitName: e.target.value })
                  }
                  className="mt-1 w-full px-3 py-2 text-xs rounded-lg border border-[#172554]/15 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800"
                />
              </label>

              <label className="block sm:col-span-2">
                <span className="text-xs font-semibold">Topic</span>
                <input
                  type="text"
                  value={editingSession.topicName}
                  onChange={(e) =>
                    setEditingSession({ ...editingSession, topicName: e.target.value })
                  }
                  className="mt-1 w-full px-3 py-2 text-xs rounded-lg border border-[#172554]/15 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold">Start Time</span>
                <input
                  type="time"
                  value={editingSession.startTime}
                  onChange={(e) =>
                    setEditingSession({ ...editingSession, startTime: e.target.value })
                  }
                  className="mt-1 w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-[#172554]/15 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold">Duration (minutes)</span>
                <input
                  type="number"
                  min={10}
                  max={180}
                  step={5}
                  value={editingSession.durationMinutes}
                  onChange={(e) =>
                    setEditingSession({
                      ...editingSession,
                      durationMinutes: Number(e.target.value) || 25,
                    })
                  }
                  className="mt-1 w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-[#172554]/15 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold">Priority</span>
                <select
                  value={editingSession.priority}
                  onChange={(e) =>
                    setEditingSession({
                      ...editingSession,
                      priority: e.target.value as SessionPriority,
                    })
                  }
                  className="mt-1 w-full px-3 py-2 text-xs rounded-lg border border-[#172554]/15 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800"
                >
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-semibold">Session Type</span>
                <select
                  value={editingSession.kind}
                  onChange={(e) =>
                    setEditingSession({
                      ...editingSession,
                      kind: e.target.value as SessionKind,
                    })
                  }
                  className="mt-1 w-full px-3 py-2 text-xs rounded-lg border border-[#172554]/15 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800"
                >
                  <option value="study">Study</option>
                  <option value="revision">Revision</option>
                  <option value="practice">Practice</option>
                  <option value="buffer">Buffer</option>
                </select>
              </label>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setEditingSession(null);
                  setIsCreating(false);
                }}
                className="px-4 py-2 text-xs font-semibold text-[#172554]/70 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveModal}
                className="px-5 py-2 text-xs font-semibold text-white bg-[#3157B7] rounded-lg"
              >
                Save Session
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
