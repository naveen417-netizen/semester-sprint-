import { useState } from 'react';
import { Download, Moon, RefreshCw, Sun, Trash2, Wrench } from 'lucide-react';
import type { StudentProfile, WorkspaceState } from '../types/academic';
import { downloadWeeklyScheduleCsv, downloadWorkspaceBackupJson } from '../lib/exports';

interface SettingsViewProps {
  workspace: WorkspaceState;
  onSaveProfile: (profile: StudentProfile) => Promise<void>;
  onOpenWizard: () => void;
  onResetDemo: () => Promise<void>;
  onClearAllData: () => Promise<void>;
}

export function SettingsView({
  workspace,
  onSaveProfile,
  onOpenWizard,
  onResetDemo,
  onClearAllData,
}: SettingsViewProps) {
  const [profile, setProfile] = useState<StudentProfile>(workspace.profile);
  const [savedNotice, setSavedNotice] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveProfile(profile);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  return (
    <div className="max-w-4xl space-y-6">
      {/* Profile & Study Preferences */}
      <form
        onSubmit={handleSave}
        className="bg-white dark:bg-slate-900 border border-[#172554]/10 dark:border-slate-800 rounded-xl p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#172554] dark:text-white">
              Student Profile & Semester Preferences
            </h2>
            <p className="text-xs text-[#172554]/60 dark:text-slate-400">
              Changes immediately personalize your dashboard and AI planning constraints.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenWizard}
            className="px-3.5 py-2 text-xs font-semibold bg-[#EAE7FF]/70 dark:bg-[#5546B8]/30 text-[#172554] dark:text-white rounded-lg inline-flex items-center gap-1.5"
          >
            <Wrench className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Edit Subjects, Timetable & Exams</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block">
            <span className="text-xs font-semibold">Student Name</span>
            <input
              type="text"
              value={profile.name}
              onChange={(e) => setProfile({ ...profile, name: e.target.value })}
              className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#172554]/15 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800"
            />
          </label>
          <label className="block">
            <span className="text-xs font-semibold">College</span>
            <input
              type="text"
              value={profile.college}
              onChange={(e) => setProfile({ ...profile, college: e.target.value })}
              className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#172554]/15 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800"
            />
          </label>
          <label className="block">
            <span className="text-xs font-semibold">Course</span>
            <input
              type="text"
              value={profile.course}
              onChange={(e) => setProfile({ ...profile, course: e.target.value })}
              className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#172554]/15 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800"
            />
          </label>
          <label className="block">
            <span className="text-xs font-semibold">Branch</span>
            <input
              type="text"
              value={profile.branch}
              onChange={(e) => setProfile({ ...profile, branch: e.target.value })}
              className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#172554]/15 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800"
            />
          </label>
          <label className="block">
            <span className="text-xs font-semibold">Current Semester</span>
            <input
              type="text"
              value={profile.semester}
              onChange={(e) => setProfile({ ...profile, semester: e.target.value })}
              className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#172554]/15 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800"
            />
          </label>
          <label className="block">
            <span className="text-xs font-semibold">Daily Study Hours</span>
            <input
              type="number"
              min={0.5}
              max={12}
              step={0.5}
              value={profile.availableStudyHoursPerDay}
              onChange={(e) =>
                setProfile({
                  ...profile,
                  availableStudyHoursPerDay: Number(e.target.value) || 3,
                })
              }
              className="mt-1 w-full px-3 py-2 text-sm font-mono-tabular rounded-lg border border-[#172554]/15 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800"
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
              className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#172554]/15 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800"
            >
              <option value="Early Morning">Early Morning</option>
              <option value="Afternoon">Afternoon</option>
              <option value="Evening">Evening</option>
              <option value="Late Night">Late Night</option>
            </select>
          </label>
          <label className="block">
            <span className="text-xs font-semibold">Academic Target</span>
            <select
              value={profile.academicTarget}
              onChange={(e) =>
                setProfile({
                  ...profile,
                  academicTarget: e.target.value as StudentProfile['academicTarget'],
                })
              }
              className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#172554]/15 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800"
            >
              <option value="Pass">Pass</option>
              <option value="Balanced">Balanced</option>
              <option value="High Performance">High Performance</option>
            </select>
          </label>
        </div>

        <div className="flex items-center justify-between pt-2">
          <div>
            {savedNotice && (
              <span className="text-xs font-semibold text-[#15803D] dark:text-emerald-400">
                Profile saved.
              </span>
            )}
          </div>
          <button
            type="submit"
            className="px-5 py-2 text-xs font-semibold text-white bg-[#3157B7] hover:bg-[#172554] rounded-lg"
          >
            Save Profile Settings
          </button>
        </div>
      </form>

      {/* Theme Settings */}
      <div className="bg-white dark:bg-slate-900 border border-[#172554]/10 dark:border-slate-800 rounded-xl p-6 flex items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-bold">Appearance Theme</h3>
          <p className="text-xs text-[#172554]/60 dark:text-slate-400 mt-0.5">
            Switch between the warm ivory Light theme and Slate Dark theme.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={async () => {
              const next = { ...profile, theme: 'light' as const };
              setProfile(next);
              await onSaveProfile(next);
            }}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg border inline-flex items-center gap-1.5 ${
              profile.theme === 'light'
                ? 'bg-[#172554] text-white border-[#172554]'
                : 'border-[#172554]/15 dark:border-slate-700'
            }`}
          >
            <Sun className="w-3.5 h-3.5" />
            <span>Light</span>
          </button>
          <button
            type="button"
            onClick={async () => {
              const next = { ...profile, theme: 'dark' as const };
              setProfile(next);
              await onSaveProfile(next);
            }}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg border inline-flex items-center gap-1.5 ${
              profile.theme === 'dark'
                ? 'bg-[#3157B7] text-white border-[#3157B7]'
                : 'border-[#172554]/15 dark:border-slate-700'
            }`}
          >
            <Moon className="w-3.5 h-3.5" />
            <span>Dark</span>
          </button>
        </div>
      </div>

      {/* Data Export, Storage Notice, and Reset */}
      <div className="bg-white dark:bg-slate-900 border border-[#172554]/10 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div>
          <h3 className="text-sm font-bold">Data Management & Privacy</h3>
          <p className="text-xs text-[#172554]/65 dark:text-slate-400 mt-1">
            Storage Mode: {workspace.storageInfo.mode}. Uploaded files are stored privately on the application server and are never exposed publicly. Cross-device cloud sync is not enabled in this hackathon prototype.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => downloadWorkspaceBackupJson(workspace)}
            className="px-4 py-2 text-xs font-semibold border border-[#172554]/15 dark:border-slate-700 rounded-lg inline-flex items-center gap-1.5 hover:border-[#3157B7]"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Full Workspace JSON</span>
          </button>

          <button
            type="button"
            onClick={() =>
              downloadWeeklyScheduleCsv(workspace.sessions, workspace.profile.semester)
            }
            className="px-4 py-2 text-xs font-semibold border border-[#172554]/15 dark:border-slate-700 rounded-lg inline-flex items-center gap-1.5 hover:border-[#3157B7]"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Timetable CSV</span>
          </button>

          <button
            type="button"
            onClick={onResetDemo}
            className="px-4 py-2 text-xs font-semibold bg-[#EAE7FF] dark:bg-[#5546B8]/30 text-[#172554] dark:text-white rounded-lg inline-flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Restore Sample Demo Data</span>
          </button>

          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            className="px-4 py-2 text-xs font-semibold bg-[#FEE2E2] text-[#991B1B] rounded-lg inline-flex items-center gap-1.5"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Reset All Data</span>
          </button>
        </div>

        {confirmClear && (
          <div className="p-4 rounded-xl bg-[#FEE2E2]/65 border border-[#B91C1C]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="text-xs font-semibold text-[#991B1B]">
              This will permanently remove your subjects, study sessions, and uploaded documents from this workspace.
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="px-3 py-1.5 text-xs font-semibold bg-white text-[#172554] rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onClearAllData();
                  setConfirmClear(false);
                }}
                className="px-3 py-1.5 text-xs font-semibold bg-[#B91C1C] text-white rounded-lg"
              >
                Confirm Reset
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
