import { useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Check,
  Loader2,
  RefreshCw,
  Sliders,
  X,
} from 'lucide-react';
import type { RescueProposal, StudySession } from '../types/academic';
import { requestRescuePlan } from '../lib/api';

interface RescueModalProps {
  sessions: StudySession[];
  onClose: () => void;
  onApplySchedule: (proposedSessions: StudySession[]) => Promise<void>;
}

export function RescueModal({ sessions, onClose, onApplySchedule }: RescueModalProps) {
  const missedSessions = sessions.filter((s) => s.status === 'missed');
  const pendingSessions = sessions.filter((s) => s.status === 'pending');
  const selectable = missedSessions.length > 0 ? missedSessions : pendingSessions;

  const [selectedIds, setSelectedIds] = useState<string[]>(
    missedSessions.length > 0
      ? missedSessions.map((s) => s.id)
      : pendingSessions[0]
        ? [pendingSessions[0].id]
        : []
  );
  const [mode, setMode] = useState<'auto' | 'select_date' | 'adjust_workload'>('auto');
  const [preferredDate, setPreferredDate] = useState(
    new Date(Date.now() + 86400000 * 2).toISOString().slice(0, 10)
  );
  const [maxExtraMinutes, setMaxExtraMinutes] = useState(30);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [proposal, setProposal] = useState<RescueProposal | null>(null);
  const [editableProposed, setEditableProposed] = useState<StudySession[]>([]);
  const [applying, setApplying] = useState(false);

  const toggleId = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleRunRescue = async (chosenMode: 'auto' | 'select_date' | 'adjust_workload') => {
    if (selectedIds.length === 0) {
      setError('Please select at least one session to reorganize.');
      return;
    }
    setMode(chosenMode);
    setLoading(true);
    setError(null);
    try {
      const res = await requestRescuePlan({
        missedSessionIds: selectedIds,
        mode: chosenMode,
        preferredDate: chosenMode === 'select_date' ? preferredDate : undefined,
        maxExtraMinutesPerDay: chosenMode === 'adjust_workload' ? maxExtraMinutes : undefined,
      });
      setProposal(res);
      setEditableProposed(res.proposedSessions);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate recovery plan.');
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async () => {
    setApplying(true);
    try {
      await onApplySchedule(editableProposed);
      onClose();
    } finally {
      setApplying(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#172554]/50 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rescue-title"
    >
      <div className="bg-white dark:bg-slate-900 border border-[#172554]/15 dark:border-slate-700 rounded-2xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-5 bg-[#EAE7FF]/55 dark:bg-[#5546B8]/20 border-b border-[#172554]/10 dark:border-slate-800 flex items-start justify-between gap-4">
          <div>
            <div className="text-xs font-bold text-[#5546B8] dark:text-[#C4B5FD]">
              RESCUE · Smart Study Recovery
            </div>
            <h2 id="rescue-title" className="text-xl font-bold text-[#172554] dark:text-white mt-0.5">
              Missed a study session? Your semester is still on track. Let&apos;s create a better plan.
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close RESCUE modal"
            className="p-2 rounded-lg text-[#172554]/70 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {/* Session selection */}
          <div>
            <div className="text-xs font-bold text-[#172554] dark:text-slate-200 mb-2">
              {missedSessions.length > 0
                ? 'Missed sessions detected in your schedule:'
                : 'Select any session you missed or need to reschedule:'}
            </div>
            {selectable.length === 0 ? (
              <p className="text-sm text-[#172554]/65 dark:text-slate-400">
                All your study sessions are completed! Nothing needs recovery right now.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {selectable.map((s) => {
                  const checked = selectedIds.includes(s.id);
                  return (
                    <label
                      key={s.id}
                      className={`p-3 rounded-lg border flex items-start gap-3 cursor-pointer transition-colors ${
                        checked
                          ? 'bg-[#EAE7FF]/45 dark:bg-[#5546B8]/25 border-[#5546B8]'
                          : 'bg-[#FAF9F6] dark:bg-slate-800/60 border-[#172554]/10 dark:border-slate-700'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleId(s.id)}
                        className="mt-1 rounded border-[#5546B8]"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#172554] dark:text-white truncate">
                          {s.topicName}
                        </div>
                        <div className="text-[11px] text-[#172554]/65 dark:text-slate-400">
                          {s.subjectName} · {s.day} {s.startTime} · {s.durationMinutes}m
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          {/* 3 Recovery Strategies */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <button
              type="button"
              disabled={loading || selectable.length === 0}
              onClick={() => handleRunRescue('auto')}
              className={`p-4 rounded-xl border text-left transition-colors disabled:opacity-50 ${
                mode === 'auto'
                  ? 'border-[#3157B7] bg-[#EAE7FF]/40 dark:bg-[#5546B8]/20'
                  : 'border-[#172554]/12 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800/50'
              }`}
            >
              <div className="flex items-center gap-2 text-sm font-bold text-[#172554] dark:text-white">
                <RefreshCw className="w-4 h-4 text-[#3157B7]" aria-hidden="true" />
                <span>1. Replan Automatically</span>
              </div>
              <p className="text-xs text-[#172554]/70 dark:text-slate-300 mt-1.5">
                Checks topic prerequisites, exams, and buffer slots to place missed work safely.
              </p>
            </button>

            <div
              className={`p-4 rounded-xl border ${
                mode === 'select_date'
                  ? 'border-[#3157B7] bg-[#EAE7FF]/40 dark:bg-[#5546B8]/20'
                  : 'border-[#172554]/12 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800/50'
              }`}
            >
              <div className="flex items-center gap-2 text-sm font-bold text-[#172554] dark:text-white">
                <Calendar className="w-4 h-4 text-[#5546B8]" aria-hidden="true" />
                <span>2. Select Another Date</span>
              </div>
              <div className="mt-2 flex items-center gap-2">
                <input
                  type="date"
                  value={preferredDate}
                  onChange={(e) => setPreferredDate(e.target.value)}
                  className="flex-1 px-2.5 py-1.5 text-xs font-mono-tabular rounded-md border border-[#172554]/15 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                <button
                  type="button"
                  disabled={loading || selectable.length === 0}
                  onClick={() => handleRunRescue('select_date')}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-[#3157B7] rounded-md disabled:opacity-50"
                >
                  Plan
                </button>
              </div>
            </div>

            <div
              className={`p-4 rounded-xl border ${
                mode === 'adjust_workload'
                  ? 'border-[#3157B7] bg-[#EAE7FF]/40 dark:bg-[#5546B8]/20'
                  : 'border-[#172554]/12 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800/50'
              }`}
            >
              <div className="flex items-center gap-2 text-sm font-bold text-[#172554] dark:text-white">
                <Sliders className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
                <span>3. Adjust Workload</span>
              </div>
              <div className="mt-2 flex items-center gap-2">
                <select
                  value={maxExtraMinutes}
                  onChange={(e) => setMaxExtraMinutes(Number(e.target.value))}
                  className="flex-1 px-2.5 py-1.5 text-xs rounded-md border border-[#172554]/15 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <option value={20}>+20 min/day cap</option>
                  <option value={30}>+30 min/day cap</option>
                  <option value={45}>+45 min/day cap</option>
                </select>
                <button
                  type="button"
                  disabled={loading || selectable.length === 0}
                  onClick={() => handleRunRescue('adjust_workload')}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0F766E] rounded-md disabled:opacity-50"
                >
                  Balance
                </button>
              </div>
            </div>
          </div>

          {loading && (
            <div className="p-6 rounded-xl border border-[#172554]/10 dark:border-slate-800 flex items-center justify-center gap-3 text-sm text-[#172554]/80 dark:text-slate-300">
              <Loader2 className="w-5 h-5 animate-spin text-[#5546B8]" />
              <span>Analyzing prerequisites, exam dates, and available study slots...</span>
            </div>
          )}

          {error && (
            <div className="p-4 rounded-xl bg-[#FEE2E2] text-[#991B1B] text-sm border border-[#B91C1C]/25">
              {error}
            </div>
          )}

          {proposal && !loading && (
            <div className="space-y-4">
              {/* Explanation & Warnings */}
              <div className="p-4 rounded-xl bg-[#D9F0EC]/65 dark:bg-teal-950/40 border border-[#0F766E]/20">
                <div className="text-xs font-bold text-[#0F766E] dark:text-teal-300 mb-1">
                  Why this schedule works
                </div>
                <p className="text-sm text-[#172554] dark:text-slate-100 leading-relaxed">
                  {proposal.explanation}
                </p>
                {proposal.prerequisiteAdjustments.length > 0 && (
                  <ul className="mt-2 space-y-1 text-xs text-[#172554]/80 dark:text-slate-300 list-disc pl-4">
                    {proposal.prerequisiteAdjustments.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                )}
              </div>

              {proposal.conflictWarnings.length > 0 && (
                <div className="p-4 rounded-xl bg-[#F4E5C5]/70 dark:bg-amber-950/40 border border-[#B45309]/25">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#92400E] dark:text-amber-300 mb-1">
                    <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                    <span>Conflicts & Workload Notes</span>
                  </div>
                  <ul className="text-xs text-[#92400E] dark:text-amber-200 list-disc pl-4 space-y-1">
                    {proposal.conflictWarnings.map((w, idx) => (
                      <li key={idx}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Original vs Proposed Comparison */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="border border-[#172554]/10 dark:border-slate-800 rounded-xl p-4">
                  <h3 className="text-xs font-bold text-[#172554]/70 dark:text-slate-400 mb-3">
                    Original Schedule
                  </h3>
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {sessions.map((s) => (
                      <div
                        key={s.id}
                        className={`p-2.5 rounded-lg text-xs border ${
                          selectedIds.includes(s.id)
                            ? 'bg-[#FEE2E2]/50 dark:bg-red-950/30 border-[#B91C1C]/25'
                            : 'bg-[#FAF9F6] dark:bg-slate-800/50 border-[#172554]/8 dark:border-slate-700'
                        }`}
                      >
                        <div className="font-semibold text-[#172554] dark:text-white">
                          {s.day} · {s.startTime} ({s.durationMinutes}m)
                        </div>
                        <div className="text-[#172554]/75 dark:text-slate-300 truncate">
                          {s.topicName} — {s.subjectName}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="border border-[#3157B7]/30 dark:border-[#5546B8]/40 rounded-xl p-4 bg-[#FAF9F6]/60 dark:bg-slate-900">
                  <h3 className="text-xs font-bold text-[#3157B7] dark:text-[#A5B4FC] mb-3">
                    Proposed Revised Schedule (Editable Start Times)
                  </h3>
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {editableProposed.map((s, idx) => (
                      <div
                        key={s.id}
                        className="p-2.5 rounded-lg text-xs bg-white dark:bg-slate-800 border border-[#172554]/10 dark:border-slate-700 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-[#172554] dark:text-white truncate">
                            {s.topicName}
                          </div>
                          <div className="text-[#172554]/65 dark:text-slate-400 truncate">
                            {s.day} · {s.durationMinutes}m · {s.subjectName}
                          </div>
                        </div>
                        <input
                          type="time"
                          value={s.startTime}
                          onChange={(e) =>
                            setEditableProposed((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, startTime: e.target.value } : item
                              )
                            )
                          }
                          className="px-2 py-1 text-xs font-mono-tabular rounded border border-[#172554]/15 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-900 shrink-0"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-[#172554]/10 dark:border-slate-800 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-[#172554]/75 dark:text-slate-300 hover:text-[#172554]"
          >
            Cancel
          </button>
          {proposal && (
            <button
              type="button"
              disabled={applying}
              onClick={handleApprove}
              className="px-5 py-2 text-xs font-semibold text-white bg-[#172554] hover:bg-[#3157B7] rounded-lg inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              {applying ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Check className="w-3.5 h-3.5" />
              )}
              <span>Approve & Update Timetable</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
