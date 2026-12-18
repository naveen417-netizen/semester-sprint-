import { useState } from 'react';
import { CheckSquare, Download, Printer, Square } from 'lucide-react';
import type { DayOfWeek, SubjectItem, WorkspaceState } from '../types/academic';
import { downloadWeeklyScheduleCsv, printCurrentView } from '../lib/exports';

interface AnalyticsViewProps {
  workspace: WorkspaceState;
  onUpdateSubjects: (subjects: SubjectItem[]) => Promise<void>;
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

export function AnalyticsView({ workspace, onUpdateSubjects }: AnalyticsViewProps) {
  const [selectedSubjectId, setSelectedSubjectId] = useState('all');

  const filteredSubjects =
    selectedSubjectId === 'all'
      ? workspace.subjects
      : workspace.subjects.filter((s) => s.id === selectedSubjectId);

  const totalTopics = filteredSubjects.reduce(
    (sum, s) => sum + s.units.reduce((us, u) => us + u.topics.length, 0),
    0
  );
  const completedTopics = filteredSubjects.reduce(
    (sum, s) =>
      sum + s.units.reduce((us, u) => us + u.topics.filter((t) => t.completed).length, 0),
    0
  );
  const remainingTopics = totalTopics - completedTopics;
  const syllabusPct = totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;

  const filteredSessions =
    selectedSubjectId === 'all'
      ? workspace.sessions
      : workspace.sessions.filter((s) => s.subjectId === selectedSubjectId);

  const plannedSessionsCount = filteredSessions.length;
  const completedSessionsCount = filteredSessions.filter((s) => s.status === 'completed').length;
  const missedSessionsCount = filteredSessions.filter((s) => s.status === 'missed').length;
  const revisionSessions = filteredSessions.filter(
    (s) => s.kind === 'revision' || s.kind === 'practice'
  );
  const revisionCompleted = revisionSessions.filter((s) => s.status === 'completed').length;

  // Weekly trend points (minutes completed per day)
  const dailyTrend = DAYS.map((d) => {
    const daySes = filteredSessions.filter((s) => s.day === d);
    return {
      day: d.slice(0, 3),
      completedMins: daySes
        .filter((s) => s.status === 'completed')
        .reduce((sum, s) => sum + s.durationMinutes, 0),
      plannedMins: daySes.reduce((sum, s) => sum + s.durationMinutes, 0),
    };
  });

  const maxTrend = Math.max(60, ...dailyTrend.map((d) => d.plannedMins));
  const svgW = 560;
  const svgH = 140;
  const padX = 28;
  const padY = 18;
  const stepX = (svgW - padX * 2) / (dailyTrend.length - 1);

  const completedPoints = dailyTrend
    .map((d, i) => {
      const x = padX + i * stepX;
      const y = svgH - padY - (d.completedMins / maxTrend) * (svgH - padY * 2);
      return `${x},${y}`;
    })
    .join(' ');

  const plannedPoints = dailyTrend
    .map((d, i) => {
      const x = padX + i * stepX;
      const y = svgH - padY - (d.plannedMins / maxTrend) * (svgH - padY * 2);
      return `${x},${y}`;
    })
    .join(' ');

  const topicsNeedingAttention = filteredSubjects.flatMap((s) =>
    s.units.flatMap((u) =>
      u.topics
        .filter((t) => !t.completed && (t.difficulty === 'Hard' || s.isWeak))
        .map((t) => ({
          subjectName: s.name,
          unitName: u.name,
          topicName: t.name,
          difficulty: t.difficulty,
          isWeak: s.isWeak,
        }))
    )
  );

  const toggleTopicCompletion = async (subjectId: string, unitId: string, topicId: string) => {
    const next = workspace.subjects.map((s) =>
      s.id === subjectId
        ? {
            ...s,
            units: s.units.map((u) =>
              u.id === unitId
                ? {
                    ...u,
                    topics: u.topics.map((t) =>
                      t.id === topicId ? { ...t, completed: !t.completed } : t
                    ),
                  }
                : u
            ),
          }
        : s
    );
    await onUpdateSubjects(next);
  };

  return (
    <div className="space-y-6">
      {/* Filter & Export Controls */}
      <div className="bg-white dark:bg-slate-900 border border-[#172554]/10 dark:border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
        <div className="flex items-center gap-3">
          <label className="text-xs font-semibold text-[#172554]/70 dark:text-slate-300">
            Filter Subject:
          </label>
          <select
            value={selectedSubjectId}
            onChange={(e) => setSelectedSubjectId(e.target.value)}
            className="px-3 py-1.5 text-xs rounded-lg border border-[#172554]/15 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800"
          >
            <option value="all">All Subjects ({workspace.subjects.length})</option>
            {workspace.subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.code} · {s.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              downloadWeeklyScheduleCsv(workspace.sessions, workspace.profile.semester)
            }
            className="px-3.5 py-2 text-xs font-semibold border border-[#172554]/15 dark:border-slate-700 rounded-lg inline-flex items-center gap-1.5 hover:border-[#3157B7]"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={printCurrentView}
            className="px-3.5 py-2 text-xs font-semibold text-white bg-[#172554] hover:bg-[#3157B7] rounded-lg inline-flex items-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Print Progress Report</span>
          </button>
        </div>
      </div>

      {/* Top Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-[#172554]/10 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-[#172554]/60 dark:text-slate-400">Syllabus Done</div>
          <div className="text-2xl font-bold font-mono-tabular mt-1">{syllabusPct}%</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-[#172554]/10 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-[#172554]/60 dark:text-slate-400">Topics Done</div>
          <div className="text-2xl font-bold font-mono-tabular text-[#15803D] dark:text-emerald-400 mt-1">
            {completedTopics}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-[#172554]/10 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-[#172554]/60 dark:text-slate-400">Topics Left</div>
          <div className="text-2xl font-bold font-mono-tabular mt-1">{remainingTopics}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-[#172554]/10 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-[#172554]/60 dark:text-slate-400">Planned Sessions</div>
          <div className="text-2xl font-bold font-mono-tabular mt-1">{plannedSessionsCount}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-[#172554]/10 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-[#172554]/60 dark:text-slate-400">Completed</div>
          <div className="text-2xl font-bold font-mono-tabular text-[#3157B7] dark:text-blue-400 mt-1">
            {completedSessionsCount}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-[#172554]/10 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-[#172554]/60 dark:text-slate-400">Missed</div>
          <div className="text-2xl font-bold font-mono-tabular text-[#B91C1C] dark:text-red-400 mt-1">
            {missedSessionsCount}
          </div>
        </div>
      </div>

      {/* Line Chart + Subject Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-[#172554]/10 dark:border-slate-800 rounded-xl p-5">
          <h3 className="text-sm font-bold text-[#172554] dark:text-white">
            Weekly Study Time Trend (Minutes)
          </h3>
          <p className="text-xs text-[#172554]/60 dark:text-slate-400 mb-3">
            Planned minutes (lavender) vs completed minutes (royal blue)
          </p>

          <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-40">
            <polyline
              fill="none"
              stroke="#C7D2FE"
              strokeWidth="2.5"
              points={plannedPoints}
            />
            <polyline
              fill="none"
              stroke="#3157B7"
              strokeWidth="3"
              points={completedPoints}
            />
            {dailyTrend.map((d, i) => {
              const x = padX + i * stepX;
              const yDone = svgH - padY - (d.completedMins / maxTrend) * (svgH - padY * 2);
              return (
                <g key={d.day}>
                  <circle cx={x} cy={yDone} r="4" fill="#172554" />
                  <text
                    x={x}
                    y={svgH - 2}
                    textAnchor="middle"
                    fontSize="10"
                    fill="currentColor"
                    opacity="0.65"
                  >
                    {d.day}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-[#172554]/10 dark:border-slate-800 rounded-xl p-5">
          <h3 className="text-sm font-bold text-[#172554] dark:text-white">
            Exam Preparation & Revision Status
          </h3>
          <p className="text-xs text-[#172554]/60 dark:text-slate-400 mb-4">
            Revision sessions completed: {revisionCompleted}/{revisionSessions.length}
          </p>

          {workspace.exams.length === 0 ? (
            <p className="text-xs text-[#172554]/60 dark:text-slate-400">
              No upcoming examinations configured.
            </p>
          ) : (
            <div className="space-y-3">
              {workspace.exams.map((ex) => {
                const daysLeft = Math.max(
                  0,
                  Math.ceil((new Date(ex.date).getTime() - Date.now()) / 86400000)
                );
                return (
                  <div
                    key={ex.id}
                    className="p-3 rounded-lg bg-[#FAF9F6] dark:bg-slate-800/60 border border-[#172554]/8 dark:border-slate-700 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{ex.subjectName}</div>
                      <div className="text-[11px] text-[#172554]/65 dark:text-slate-400 truncate">
                        {ex.examType} · {ex.syllabusScope}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-xs font-mono-tabular font-bold text-[#3157B7] dark:text-blue-400">
                        {daysLeft}d left
                      </div>
                      <div className="text-[11px] font-mono-tabular text-[#172554]/60 dark:text-slate-400">
                        {ex.date}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Subject & Unit Syllabus Progress (Interactive Checkoff) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-[#172554]/10 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div>
            <h3 className="text-base font-bold text-[#172554] dark:text-white">
              Subject & Unit Syllabus Progress
            </h3>
            <p className="text-xs text-[#172554]/60 dark:text-slate-400">
              Click any topic to update your real syllabus completion metrics.
            </p>
          </div>

          <div className="space-y-5">
            {filteredSubjects.map((sub) => {
              const subTopics = sub.units.reduce((s, u) => s + u.topics.length, 0);
              const subDone = sub.units.reduce(
                (s, u) => s + u.topics.filter((t) => t.completed).length,
                0
              );
              const subPct = subTopics > 0 ? Math.round((subDone / subTopics) * 100) : 0;

              return (
                <div key={sub.id} className="space-y-2.5 pb-4 border-b border-[#172554]/8 dark:border-slate-800 last:border-0 last:pb-0">
                  <div className="flex items-center justify-between">
                    <div className="text-sm font-bold">
                      {sub.code} · {sub.name}
                      {sub.isWeak && (
                        <span className="ml-2 text-[11px] font-semibold text-[#B45309]">
                          Focus Subject
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-mono-tabular font-bold">
                      {subDone}/{subTopics} ({subPct}%)
                    </span>
                  </div>

                  {sub.units.map((unit) => {
                    const uDone = unit.topics.filter((t) => t.completed).length;
                    const uPct =
                      unit.topics.length > 0
                        ? Math.round((uDone / unit.topics.length) * 100)
                        : 0;
                    return (
                      <div key={unit.id} className="pl-3 space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-semibold text-[#172554]/80 dark:text-slate-300">
                          <span>{unit.name}</span>
                          <span className="font-mono-tabular">{uPct}%</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          {unit.topics.map((topic) => (
                            <button
                              key={topic.id}
                              type="button"
                              onClick={() => toggleTopicCompletion(sub.id, unit.id, topic.id)}
                              className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-left text-xs border transition-colors ${
                                topic.completed
                                  ? 'bg-[#DCFCE7]/50 dark:bg-emerald-950/30 border-[#15803D]/20 text-[#15803D] dark:text-emerald-300'
                                  : 'bg-[#FAF9F6] dark:bg-slate-800/50 border-[#172554]/8 dark:border-slate-700'
                              }`}
                            >
                              {topic.completed ? (
                                <CheckSquare className="w-3.5 h-3.5 shrink-0" />
                              ) : (
                                <Square className="w-3.5 h-3.5 shrink-0 opacity-50" />
                              )}
                              <span className="truncate">{topic.name}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-[#172554]/10 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <h3 className="text-base font-bold text-[#172554] dark:text-white">
            Topics Requiring Attention
          </h3>
          <p className="text-xs text-[#172554]/60 dark:text-slate-400">
            Incomplete topics marked Hard or belonging to weak subjects.
          </p>

          {topicsNeedingAttention.length === 0 ? (
            <p className="text-xs text-[#15803D] dark:text-emerald-400 py-6">
              All high-priority and weak-subject topics are marked complete!
            </p>
          ) : (
            <div className="divide-y divide-[#172554]/8 dark:divide-slate-800">
              {topicsNeedingAttention.map((t, idx) => (
                <div key={idx} className="py-2.5">
                  <div className="text-xs font-bold text-[#172554] dark:text-white">
                    {t.topicName}
                  </div>
                  <div className="text-[11px] text-[#172554]/65 dark:text-slate-400">
                    {t.subjectName} · {t.unitName} · {t.difficulty}
                    {t.isWeak ? ' · Weak Subject' : ''}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
