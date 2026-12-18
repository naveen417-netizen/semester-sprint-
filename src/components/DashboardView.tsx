import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  FolderOpen,
  Plus,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import type { DayOfWeek, StudySession, WorkspaceState } from '../types/academic';

interface DashboardViewProps {
  workspace: WorkspaceState;
  onStartLearning: (session: StudySession) => void;
  onToggleSessionStatus: (sessionId: string, status: StudySession['status']) => void;
  onOpenCreateSession: () => void;
  onNavigate: (tab: 'planner' | 'ai' | 'library' | 'analytics' | 'settings') => void;
  onOpenRescue: () => void;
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

function getGreeting(): string {
  const hr = new Date().getHours();
  if (hr < 12) return 'Good morning';
  if (hr < 17) return 'Good afternoon';
  return 'Good evening';
}

function getTodayName(): DayOfWeek {
  const map: DayOfWeek[] = [
    'Sunday',
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
  ];
  return map[new Date().getDay()];
}

export function DashboardView({
  workspace,
  onStartLearning,
  onToggleSessionStatus,
  onOpenCreateSession,
  onNavigate,
  onOpenRescue,
}: DashboardViewProps) {
  const todayDay = getTodayName();
  const todaySessions = workspace.sessions
    .filter((s) => s.day === todayDay)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  const todayCompleted = todaySessions.filter((s) => s.status === 'completed').length;
  const todayPending = todaySessions.filter((s) => s.status === 'pending').length;
  const missedCount = workspace.sessions.filter((s) => s.status === 'missed').length;

  const totalTopics = workspace.subjects.reduce(
    (sum, sub) => sum + sub.units.reduce((uSum, u) => uSum + u.topics.length, 0),
    0
  );
  const completedTopics = workspace.subjects.reduce(
    (sum, sub) =>
      sum + sub.units.reduce((uSum, u) => uSum + u.topics.filter((t) => t.completed).length, 0),
    0
  );
  const syllabusPercent = totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;

  const totalSessions = workspace.sessions.length;
  const completedSessionsAll = workspace.sessions.filter((s) => s.status === 'completed').length;
  const consistencyPercent =
    totalSessions > 0 ? Math.round((completedSessionsAll / totalSessions) * 100) : 0;

  const upcomingExams = [...workspace.exams].sort((a, b) => a.date.localeCompare(b.date));
  const nextExam = upcomingExams[0];
  const daysToNextExam = nextExam
    ? Math.max(
        0,
        Math.ceil((new Date(nextExam.date).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
      )
    : null;

  const plannedMinutesToday = todaySessions.reduce((sum, s) => sum + s.durationMinutes, 0);
  const availableMinutesToday = Math.max(
    0,
    Math.round(workspace.profile.availableStudyHoursPerDay * 60 - plannedMinutesToday)
  );

  // Weekly consistency bars derived strictly from real sessions
  const weeklyBars = DAYS.map((day) => {
    const daySessions = workspace.sessions.filter((s) => s.day === day);
    const doneMins = daySessions
      .filter((s) => s.status === 'completed')
      .reduce((sum, s) => sum + s.durationMinutes, 0);
    const plannedMins = daySessions.reduce((sum, s) => sum + s.durationMinutes, 0);
    return {
      short: day.slice(0, 3),
      doneMins,
      plannedMins,
    };
  });
  const maxBarMins = Math.max(60, ...weeklyBars.map((b) => b.plannedMins));

  return (
    <div className="space-y-6">
      {/* Welcome Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-[#172554]/10 dark:border-slate-800 rounded-xl p-6">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-[#172554] dark:text-white">
            {getGreeting()}, {workspace.profile.name || 'Student'}
          </h2>
          <p className="text-sm text-[#172554]/70 dark:text-slate-300 mt-1">
            {missedCount > 0
              ? `You have ${missedCount} missed session${missedCount > 1 ? 's' : ''} this week—use RESCUE anytime to rebalance without overloading today.`
              : todayPending > 0
                ? `${todayPending} focused session${todayPending > 1 ? 's' : ''} queued for ${todayDay}. Keep a steady pace.`
                : `Your ${todayDay} study blocks are clear. Review notes or plan your next sprint.`}
          </p>
          {workspace.profile.isDemoData && (
            <p className="text-xs text-[#5546B8] dark:text-[#C4B5FD] mt-2 font-medium">
              Viewing Sample Demo Workspace · Customize your profile anytime in Settings
            </p>
          )}
        </div>

        {/* Quick Actions */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenCreateSession}
            className="px-3.5 py-2 text-xs font-semibold text-white bg-[#3157B7] hover:bg-[#172554] rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Create Study Session</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('library')}
            className="px-3.5 py-2 text-xs font-semibold text-[#172554] dark:text-slate-100 bg-[#FAF9F6] dark:bg-slate-800 border border-[#172554]/15 dark:border-slate-700 hover:border-[#3157B7] rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Open My Library</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('ai')}
            className="px-3.5 py-2 text-xs font-semibold text-[#172554] dark:text-slate-100 bg-[#D9F0EC]/70 dark:bg-teal-950/50 border border-[#0F766E]/20 hover:border-[#0F766E] rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#0F766E] dark:text-teal-300" aria-hidden="true" />
            <span>Ask AI</span>
          </button>

          <button
            type="button"
            onClick={onOpenRescue}
            className="px-3.5 py-2 text-xs font-bold text-white bg-[#5546B8] hover:bg-[#172554] rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>RESCUE{missedCount > 0 ? ` (${missedCount})` : ''}</span>
          </button>
        </div>
      </div>

      {/* Today's & Semester Overview Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white dark:bg-slate-900 border border-[#172554]/10 dark:border-slate-800 rounded-xl p-5">
          <h3 className="text-sm font-bold text-[#172554] dark:text-white mb-4">
            Today&apos;s Overview ({todayDay})
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <div className="text-xs text-[#172554]/60 dark:text-slate-400">Study Sessions</div>
              <div className="text-2xl font-bold font-mono-tabular mt-1">{todaySessions.length}</div>
            </div>
            <div>
              <div className="text-xs text-[#172554]/60 dark:text-slate-400">Completed</div>
              <div className="text-2xl font-bold font-mono-tabular text-[#15803D] dark:text-emerald-400 mt-1">
                {todayCompleted}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#172554]/60 dark:text-slate-400">Pending</div>
              <div className="text-2xl font-bold font-mono-tabular text-[#3157B7] dark:text-blue-400 mt-1">
                {todayPending}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#172554]/60 dark:text-slate-400">Open Buffer</div>
              <div className="text-2xl font-bold font-mono-tabular mt-1">
                {availableMinutesToday}m
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-[#172554]/10 dark:border-slate-800 rounded-xl p-5">
          <h3 className="text-sm font-bold text-[#172554] dark:text-white mb-4">
            Semester Overview
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <div className="text-xs text-[#172554]/60 dark:text-slate-400">Syllabus Done</div>
              <div className="text-2xl font-bold font-mono-tabular mt-1">{syllabusPercent}%</div>
            </div>
            <div>
              <div className="text-xs text-[#172554]/60 dark:text-slate-400">Topics Covered</div>
              <div className="text-2xl font-bold font-mono-tabular mt-1">
                {completedTopics}/{totalTopics}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#172554]/60 dark:text-slate-400">Next Exam</div>
              <div className="text-lg font-bold font-mono-tabular mt-1 truncate">
                {daysToNextExam !== null ? `${daysToNextExam}d` : 'None'}
              </div>
              {nextExam && (
                <div className="text-[11px] text-[#172554]/60 dark:text-slate-400 truncate">
                  {nextExam.subjectName}
                </div>
              )}
            </div>
            <div>
              <div className="text-xs text-[#172554]/60 dark:text-slate-400">Consistency</div>
              <div className="text-2xl font-bold font-mono-tabular text-[#5546B8] dark:text-[#C4B5FD] mt-1">
                {consistencyPercent}%
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Split: Today's Timeline + Weekly Progress Chart & Subject Snapshot */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Today's Study Plan Timeline */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-[#172554]/10 dark:border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-[#172554] dark:text-white">
                Today&apos;s Study Plan
              </h3>
              <p className="text-xs text-[#172554]/60 dark:text-slate-400">
                Chronological blocks for {todayDay}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('planner')}
              className="text-xs font-semibold text-[#3157B7] dark:text-blue-400 hover:underline inline-flex items-center gap-1"
            >
              <span>Full Planner</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          {todaySessions.length === 0 ? (
            <div className="py-10 text-center border border-dashed border-[#172554]/15 dark:border-slate-700 rounded-lg">
              <p className="text-sm font-medium text-[#172554]/75 dark:text-slate-300">
                No sessions scheduled for {todayDay}.
              </p>
              <button
                type="button"
                onClick={onOpenCreateSession}
                className="mt-3 px-4 py-2 text-xs font-semibold text-white bg-[#3157B7] rounded-lg"
              >
                Add a Study Session
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#172554]/8 dark:divide-slate-800">
              {todaySessions.map((session) => (
                <div
                  key={session.id}
                  className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs text-[#172554]/60 dark:text-slate-400">
                      <span className="font-mono-tabular font-semibold text-[#172554] dark:text-slate-200">
                        {session.startTime}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">{session.durationMinutes} min</span>
                      <span aria-hidden="true">·</span>
                      <span>Priority: {session.priority}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          session.status === 'completed'
                            ? 'text-[#15803D] dark:text-emerald-400 font-semibold'
                            : session.status === 'missed'
                              ? 'text-[#B91C1C] dark:text-red-400 font-semibold'
                              : 'text-[#3157B7] dark:text-blue-400 font-semibold'
                        }
                      >
                        {session.status === 'completed'
                          ? 'Completed'
                          : session.status === 'missed'
                            ? 'Missed'
                            : 'Scheduled'}
                      </span>
                    </div>
                    <div className="text-sm font-bold text-[#172554] dark:text-white mt-0.5 truncate">
                      {session.topicName}
                    </div>
                    <div className="text-xs text-[#172554]/70 dark:text-slate-400 truncate">
                      {session.subjectName} · {session.unitName}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onStartLearning(session)}
                      className="px-3 py-1.5 text-xs font-semibold text-[#172554] dark:text-slate-100 bg-[#EAE7FF]/70 dark:bg-[#5546B8]/30 hover:bg-[#EAE7FF] rounded-lg inline-flex items-center gap-1 whitespace-nowrap"
                    >
                      <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Start Learning</span>
                    </button>

                    {session.status !== 'completed' ? (
                      <button
                        type="button"
                        onClick={() => onToggleSessionStatus(session.id, 'completed')}
                        className="px-3 py-1.5 text-xs font-semibold text-[#15803D] dark:text-emerald-300 bg-[#DCFCE7] dark:bg-emerald-950/60 hover:bg-[#bbf7d0] rounded-lg inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Mark Complete</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onToggleSessionStatus(session.id, 'pending')}
                        className="px-3 py-1.5 text-xs font-medium text-[#172554]/70 dark:text-slate-300 border border-[#172554]/15 dark:border-slate-700 rounded-lg whitespace-nowrap"
                      >
                        Undo
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Column: Weekly Progress Chart + Subject Progress */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white dark:bg-slate-900 border border-[#172554]/10 dark:border-slate-800 rounded-xl p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-bold text-[#172554] dark:text-white">
                  Weekly Study Activity
                </h3>
                <p className="text-xs text-[#172554]/60 dark:text-slate-400">
                  Completed vs planned minutes from your schedule
                </p>
              </div>
              <Clock className="w-4 h-4 text-[#3157B7]" aria-hidden="true" />
            </div>

            <div className="grid grid-cols-7 gap-2 items-end h-32 pt-2">
              {weeklyBars.map((bar) => {
                const plannedHeight = Math.max(8, Math.round((bar.plannedMins / maxBarMins) * 100));
                const doneHeight =
                  bar.plannedMins > 0 ? Math.round((bar.doneMins / maxBarMins) * 100) : 0;
                return (
                  <div key={bar.short} className="flex flex-col items-center gap-1.5 h-full justify-end">
                    <div className="w-full max-w-[28px] h-24 bg-[#FAF9F6] dark:bg-slate-800 rounded-md relative overflow-hidden flex items-end border border-[#172554]/8 dark:border-slate-700">
                      <div
                        style={{ height: `${plannedHeight}%` }}
                        className="w-full bg-[#EAE7FF] dark:bg-slate-700 absolute bottom-0 left-0 right-0"
                      />
                      <div
                        style={{ height: `${doneHeight}%` }}
                        className="w-full bg-[#3157B7] relative z-10 rounded-t-sm"
                      />
                    </div>
                    <span className="text-[11px] font-mono-tabular text-[#172554]/70 dark:text-slate-400">
                      {bar.short}
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="flex items-center gap-4 mt-3 text-[11px] text-[#172554]/65 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#3157B7] inline-block" />
                Completed
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#EAE7FF] dark:bg-slate-700 inline-block" />
                Planned
              </span>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-[#172554]/10 dark:border-slate-800 rounded-xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-[#172554] dark:text-white">
                Subject Completion
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('analytics')}
                className="text-xs font-semibold text-[#3157B7] dark:text-blue-400 hover:underline"
              >
                View Analytics
              </button>
            </div>
            <div className="space-y-3">
              {workspace.subjects.map((sub) => {
                const subTotal = sub.units.reduce((s, u) => s + u.topics.length, 0);
                const subDone = sub.units.reduce(
                  (s, u) => s + u.topics.filter((t) => t.completed).length,
                  0
                );
                const pct = subTotal > 0 ? Math.round((subDone / subTotal) * 100) : 0;
                return (
                  <div key={sub.id}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-semibold text-[#172554] dark:text-slate-200 truncate pr-2">
                        {sub.code} · {sub.name}
                      </span>
                      <span className="font-mono-tabular text-[#172554]/70 dark:text-slate-400 shrink-0">
                        {pct}%
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[#FAF9F6] dark:bg-slate-800 overflow-hidden border border-[#172554]/8 dark:border-slate-700">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${pct}%`, backgroundColor: sub.color || '#3157B7' }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
