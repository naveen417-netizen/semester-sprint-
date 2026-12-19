import { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Calendar,
  FolderArchive,
  HelpCircle,
  LayoutDashboard,
  Loader2,
  Menu,
  Search,
  Settings,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import type {
  AcademicDocument,
  LibraryFolder,
  StudentProfile,
  StudySession,
  SubjectItem,
  WorkspaceState,
} from './types/academic';
import {
  clearWorkspaceData,
  fetchWorkspaceState,
  generateAiStudyPlan,
  resetToDemoWorkspace,
  saveWorkspaceState,
} from './lib/api';
import { LandingPage } from './components/LandingPage';
import { OnboardingWizard } from './components/OnboardingWizard';
import { DashboardView } from './components/DashboardView';
import { StudyPlannerView } from './components/StudyPlannerView';
import { RescueModal } from './components/RescueModal';
import { AiLearningView } from './components/AiLearningView';
import { MyLibraryView } from './components/MyLibraryView';
import { AnalyticsView } from './components/AnalyticsView';
import { SettingsView } from './components/SettingsView';

type AppScreen = 'landing' | 'onboarding' | 'workspace';
type WorkspaceTab = 'dashboard' | 'planner' | 'ai' | 'library' | 'analytics' | 'settings';

export default function App() {
  const [workspace, setWorkspace] = useState<WorkspaceState | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [screen, setScreen] = useState<AppScreen>('landing');
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [rescueOpen, setRescueOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  // Global search
  const [globalQuery, setGlobalQuery] = useState('');

  // Context handoff to AI Learning
  const [aiContext, setAiContext] = useState<{
    subjectId?: string;
    subjectName?: string;
    unitName?: string;
    topicName?: string;
  } | null>(null);

  const loadInitialState = () => {
    setLoading(true);
    setLoadError(null);
    fetchWorkspaceState()
      .then((data) => {
        setWorkspace(data);
        if (data.profile.theme === 'dark') {
          document.documentElement.classList.add('dark');
        } else {
          document.documentElement.classList.remove('dark');
        }
      })
      .catch((err) => {
        setLoadError(
          err instanceof Error
            ? err.message
            : 'Unable to connect to the Semester Sprint backend API.'
        );
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadInitialState();
  }, []);

  useEffect(() => {
    if (!workspace) return;
    if (workspace.profile.theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [workspace?.profile.theme]);

  const searchResults = useMemo(() => {
    if (!workspace || !globalQuery.trim()) return [];
    const q = globalQuery.toLowerCase();
    const hits: Array<{
      id: string;
      kind: string;
      label: string;
      sublabel: string;
      tab: WorkspaceTab;
    }> = [];

    for (const s of workspace.subjects) {
      if (s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q)) {
        hits.push({
          id: `sub-${s.id}`,
          kind: 'Subject',
          label: `${s.code} · ${s.name}`,
          sublabel: `${s.units.length} units`,
          tab: 'analytics',
        });
      }
      for (const u of s.units) {
        for (const t of u.topics) {
          if (t.name.toLowerCase().includes(q)) {
            hits.push({
              id: `top-${t.id}`,
              kind: 'Topic',
              label: t.name,
              sublabel: `${s.name} · ${u.name}`,
              tab: 'ai',
            });
          }
        }
      }
    }

    for (const ses of workspace.sessions) {
      if (
        ses.topicName.toLowerCase().includes(q) ||
        ses.subjectName.toLowerCase().includes(q)
      ) {
        hits.push({
          id: `ses-${ses.id}`,
          kind: 'Session',
          label: ses.topicName,
          sublabel: `${ses.day} ${ses.startTime} · ${ses.subjectName}`,
          tab: 'planner',
        });
      }
    }

    for (const doc of workspace.documents) {
      if (
        doc.title.toLowerCase().includes(q) ||
        doc.originalFilename.toLowerCase().includes(q)
      ) {
        hits.push({
          id: `doc-${doc.id}`,
          kind: 'Document',
          label: doc.title,
          sublabel: `${doc.category} · ${doc.subjectName}`,
          tab: 'library',
        });
      }
    }

    for (const pyq of workspace.extractedQuestions) {
      if (pyq.questionText.toLowerCase().includes(q)) {
        hits.push({
          id: `pyq-${pyq.id}`,
          kind: 'PYQ',
          label: pyq.questionText.slice(0, 72),
          sublabel: `${pyq.subjectName} · ${pyq.academicYear}`,
          tab: 'library',
        });
      }
    }

    return hits.slice(0, 8);
  }, [workspace, globalQuery]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] dark:bg-[#0B1120] flex items-center justify-center">
        <div className="flex items-center gap-3 text-sm font-semibold text-[#172554] dark:text-slate-200">
          <Loader2 className="w-5 h-5 animate-spin text-[#3157B7]" />
          <span>Loading Semester Sprint...</span>
        </div>
      </div>
    );
  }

  if (loadError || !workspace) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] dark:bg-[#0B1120] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-[#172554]/10 dark:border-slate-800 rounded-2xl p-6 space-y-4">
          <div>
            <h1 className="text-lg font-bold text-[#172554] dark:text-white">
              Unable to load Semester Sprint
            </h1>
            <p className="text-xs text-[#172554]/70 dark:text-slate-300 mt-1">
              {loadError || 'The backend API did not return workspace data.'}
            </p>
          </div>
          <button
            type="button"
            onClick={loadInitialState}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#3157B7] hover:bg-[#172554] rounded-lg transition-colors"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  const nextExam = [...workspace.exams].sort((a, b) => a.date.localeCompare(b.date))[0];
  const nextExamDays = nextExam
    ? Math.max(0, Math.ceil((new Date(nextExam.date).getTime() - Date.now()) / 86400000))
    : null;

  if (screen === 'landing') {
    return (
      <LandingPage
        hasExistingWorkspace={workspace.profile.onboardingCompleted}
        onGetStarted={() => setScreen('onboarding')}
        onOpenDashboard={() => {
          setScreen('workspace');
          setActiveTab('dashboard');
        }}
        onLoadDemo={async () => {
          const demo = await resetToDemoWorkspace();
          setWorkspace(demo);
          setScreen('workspace');
          setActiveTab('dashboard');
        }}
      />
    );
  }

  if (screen === 'onboarding') {
    return (
      <OnboardingWizard
        initialProfile={workspace.profile}
        initialSubjects={workspace.subjects}
        initialTimetable={workspace.timetable}
        initialExams={workspace.exams}
        onCancel={() =>
          setScreen(workspace.profile.onboardingCompleted ? 'workspace' : 'landing')
        }
        onUseDemo={async () => {
          const demo = await resetToDemoWorkspace();
          setWorkspace(demo);
          setScreen('workspace');
          setActiveTab('dashboard');
        }}
        onComplete={async ({ profile, subjects, timetable, exams, autoGeneratePlan }) => {
          const saved = await saveWorkspaceState({
            profile,
            subjects,
            timetable,
            exams,
          });
          setWorkspace(saved);
          if (autoGeneratePlan) {
            try {
              const planned = await generateAiStudyPlan();
              setWorkspace(planned.state);
            } catch {
              // If Gemini key isn't configured yet, keep saved profile/subjects and proceed cleanly
            }
          }
          setScreen('workspace');
          setActiveTab('dashboard');
        }}
      />
    );
  }

  const navItems: Array<{
    id: WorkspaceTab;
    label: string;
    icon: typeof LayoutDashboard;
  }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'planner', label: 'Study Planner', icon: Calendar },
    { id: 'ai', label: 'AI Learning', icon: Sparkles },
    { id: 'library', label: 'My Library', icon: FolderArchive },
    { id: 'analytics', label: 'Progress Analytics', icon: BarChart3 },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const pageTitles: Record<WorkspaceTab, string> = {
    dashboard: 'Dashboard',
    planner: 'Study Planner',
    ai: 'AI Learning Assistant',
    library: 'My Library',
    analytics: 'Progress Analytics',
    settings: 'Settings',
  };

  const handleToggleSessionStatus = async (
    sessionId: string,
    status: StudySession['status']
  ) => {
    const nextSessions = workspace.sessions.map((s) =>
      s.id === sessionId ? { ...s, status } : s
    );
    const updated = await saveWorkspaceState({ sessions: nextSessions });
    setWorkspace(updated);
  };

  const handleStartLearningFromSession = (session: StudySession) => {
    setAiContext({
      subjectId: session.subjectId,
      subjectName: session.subjectName,
      unitName: session.unitName,
      topicName: session.topicName,
    });
    setActiveTab('ai');
  };

  const handleAskAiFromDoc = (doc: AcademicDocument) => {
    setAiContext({
      subjectId: doc.subjectId,
      subjectName: doc.subjectName,
      unitName: doc.unitName,
      topicName: doc.topicName,
    });
    setActiveTab('ai');
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] dark:bg-[#0B1120] text-[#172554] dark:text-slate-100 flex">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col bg-[#172554] text-white border-r border-white/10 no-print">
        <div className="px-5 py-5 border-b border-white/10">
          <button
            type="button"
            onClick={() => setScreen('landing')}
            className="text-left flex items-center gap-2.5 w-full"
          >
            <span className="w-8 h-8 rounded-lg bg-[#3157B7] text-white flex items-center justify-center text-sm font-extrabold">
              S
            </span>
            <div>
              <div className="font-display font-extrabold text-base leading-tight">
                Semester Sprint
              </div>
              <div className="text-[11px] text-white/65">Plan smarter. Finish stronger.</div>
            </div>
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full px-3.5 py-2.5 rounded-lg text-sm font-medium flex items-center gap-3 transition-colors ${
                  active
                    ? 'bg-[#3157B7] text-white font-semibold'
                    : 'text-white/75 hover:bg-white/8 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Bottom Sidebar Profile & Help */}
        <div className="p-3 border-t border-white/10 space-y-1">
          <div className="px-3 py-2.5 rounded-lg bg-white/6 flex items-center gap-3">
            {!avatarFailed ? (
              <img
                src="/src/assets/images/student_avatar_scholar_1797605929986.jpg"
                alt={workspace.profile.name || 'Student avatar'}
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
                className="w-8 h-8 rounded-full object-cover shrink-0"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-[#3157B7] flex items-center justify-center text-xs font-bold shrink-0">
                {(workspace.profile.name || 'S').slice(0, 1)}
              </div>
            )}
            <div className="min-w-0">
              <div className="text-xs font-bold truncate">
                {workspace.profile.name || 'Student'}
              </div>
              <div className="text-[11px] text-white/65 truncate">
                {workspace.profile.semester}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className="w-full px-3 py-2 text-xs text-white/75 hover:text-white hover:bg-white/8 rounded-lg flex items-center gap-2.5"
          >
            <User className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Profile settings</span>
          </button>

          <button
            type="button"
            onClick={() => setHelpOpen(true)}
            className="w-full px-3 py-2 text-xs text-white/75 hover:text-white hover:bg-white/8 rounded-lg flex items-center gap-2.5"
          >
            <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Help & Guide</span>
          </button>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#172554]/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[82vw] bg-[#172554] text-white flex flex-col z-10">
            <div className="p-4 border-b border-white/10 flex items-center justify-between">
              <span className="font-display font-extrabold text-base">Semester Sprint</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="p-1.5"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full px-3.5 py-2.5 rounded-lg text-sm font-medium flex items-center gap-3 ${
                      activeTab === item.id ? 'bg-[#3157B7] text-white' : 'text-white/80'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-3 border-t border-white/10">
              <button
                type="button"
                onClick={() => {
                  setHelpOpen(true);
                  setMobileMenuOpen(false);
                }}
                className="w-full px-3 py-2 text-xs text-white/80 flex items-center gap-2"
              >
                <HelpCircle className="w-4 h-4" />
                <span>Help & Guide</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Viewport */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="bg-white dark:bg-slate-900 border-b border-[#172554]/10 dark:border-slate-800 px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4 sticky top-0 z-20 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-lg border border-[#172554]/15 dark:border-slate-700"
            >
              <Menu className="w-4 h-4" />
            </button>
            <h1 className="text-lg sm:text-xl font-bold text-[#172554] dark:text-white truncate">
              {pageTitles[activeTab]}
            </h1>
          </div>

          {/* Global Search */}
          <div className="relative flex-1 max-w-md hidden md:block">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-[#172554]/45 dark:text-slate-400" />
            <input
              type="text"
              value={globalQuery}
              onChange={(e) => setGlobalQuery(e.target.value)}
              placeholder="Search subjects, topics, sessions, notes, PYQs..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-[#172554]/12 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800 focus:outline-none focus:border-[#3157B7]"
            />
            {searchResults.length > 0 && (
              <div className="absolute left-0 right-0 top-11 bg-white dark:bg-slate-900 border border-[#172554]/15 dark:border-slate-700 rounded-xl shadow-lg overflow-hidden z-40">
                {searchResults.map((hit) => (
                  <button
                    key={hit.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(hit.tab);
                      setGlobalQuery('');
                    }}
                    className="w-full px-4 py-2.5 text-left hover:bg-[#FAF9F6] dark:hover:bg-slate-800 border-b border-[#172554]/6 dark:border-slate-800 last:border-0"
                  >
                    <div className="text-xs font-bold text-[#172554] dark:text-white truncate">
                      {hit.label}
                    </div>
                    <div className="text-[11px] text-[#172554]/60 dark:text-slate-400 truncate">
                      {hit.kind} · {hit.sublabel}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right Header Metadata & Profile Menu */}
          <div className="flex items-center gap-4 shrink-0 text-xs">
            <div className="hidden xl:flex items-center gap-2 text-[#172554]/70 dark:text-slate-300">
              <span className="font-semibold text-[#172554] dark:text-white">
                {workspace.profile.semester}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {nextExam
                  ? `Next Exam: ${nextExam.subjectName} (${nextExamDays}d)`
                  : 'No upcoming exams'}
              </span>
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((v) => !v)}
                className="px-3 py-1.5 rounded-lg border border-[#172554]/12 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800 font-semibold text-xs whitespace-nowrap"
              >
                {workspace.profile.name || 'Student'}
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-48 bg-white dark:bg-slate-900 border border-[#172554]/12 dark:border-slate-700 rounded-xl shadow-lg py-1.5 z-40">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('settings');
                      setProfileMenuOpen(false);
                    }}
                    className="w-full px-4 py-2 text-left text-xs hover:bg-[#FAF9F6] dark:hover:bg-slate-800"
                  >
                    Profile & Settings
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setScreen('onboarding');
                      setProfileMenuOpen(false);
                    }}
                    className="w-full px-4 py-2 text-left text-xs hover:bg-[#FAF9F6] dark:hover:bg-slate-800"
                  >
                    Run Setup Wizard
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setScreen('landing');
                      setProfileMenuOpen(false);
                    }}
                    className="w-full px-4 py-2 text-left text-xs hover:bg-[#FAF9F6] dark:hover:bg-slate-800"
                  >
                    Welcome Page
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Active Workspace Content */}
        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          {activeTab === 'dashboard' && (
            <DashboardView
              workspace={workspace}
              onStartLearning={handleStartLearningFromSession}
              onToggleSessionStatus={handleToggleSessionStatus}
              onOpenCreateSession={() => setActiveTab('planner')}
              onNavigate={(tab) => setActiveTab(tab)}
              onOpenRescue={() => setRescueOpen(true)}
            />
          )}

          {activeTab === 'planner' && (
            <StudyPlannerView
              workspace={workspace}
              onSaveSessions={async (sessions) => {
                const updated = await saveWorkspaceState({ sessions });
                setWorkspace(updated);
              }}
              onGenerateAiPlan={async () => {
                const res = await generateAiStudyPlan();
                setWorkspace(res.state);
              }}
              onOpenRescue={() => setRescueOpen(true)}
              onStartLearning={handleStartLearningFromSession}
            />
          )}

          {activeTab === 'ai' && (
            <AiLearningView
              workspace={workspace}
              initialContext={aiContext}
              onConsumeContext={() => setAiContext(null)}
            />
          )}

          {activeTab === 'library' && (
            <MyLibraryView
              workspace={workspace}
              onWorkspaceUpdate={setWorkspace}
              onSaveFolders={async (folders: LibraryFolder[]) => {
                const updated = await saveWorkspaceState({ folders });
                setWorkspace(updated);
              }}
              onAskAiFromDoc={handleAskAiFromDoc}
            />
          )}

          {activeTab === 'analytics' && (
            <AnalyticsView
              workspace={workspace}
              onUpdateSubjects={async (subjects: SubjectItem[]) => {
                const updated = await saveWorkspaceState({ subjects });
                setWorkspace(updated);
              }}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              workspace={workspace}
              onSaveProfile={async (profile: StudentProfile) => {
                const updated = await saveWorkspaceState({ profile });
                setWorkspace(updated);
              }}
              onOpenWizard={() => setScreen('onboarding')}
              onResetDemo={async () => {
                const demo = await resetToDemoWorkspace();
                setWorkspace(demo);
              }}
              onClearAllData={async () => {
                const empty = await clearWorkspaceData();
                setWorkspace(empty);
                setScreen('onboarding');
              }}
            />
          )}
        </main>
      </div>

      {/* RESCUE Modal */}
      {rescueOpen && (
        <RescueModal
          sessions={workspace.sessions}
          onClose={() => setRescueOpen(false)}
          onApplySchedule={async (proposedSessions) => {
            const updated = await saveWorkspaceState({ sessions: proposedSessions });
            setWorkspace(updated);
          }}
        />
      )}

      {/* Help Modal */}
      {helpOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#172554]/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white dark:bg-slate-900 border border-[#172554]/15 dark:border-slate-700 rounded-2xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-base">
                <BookOpen className="w-4 h-4 text-[#3157B7]" />
                <span>Semester Sprint Guide</span>
              </div>
              <button type="button" onClick={() => setHelpOpen(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="text-xs leading-relaxed space-y-2 text-[#172554]/80 dark:text-slate-300">
              <p>
                <strong>1. Study Planner:</strong> Generate a balanced 20–30 minute block schedule around your college timetable, or drag sessions across days.
              </p>
              <p>
                <strong>2. RESCUE Recovery:</strong> Mark any session as missed and open RESCUE to reorder prerequisites (like Java Inheritance before Polymorphism) without overloading tomorrow.
              </p>
              <p>
                <strong>3. My Library & Ask My Notes:</strong> Upload private PDFs, DOCX/TXT notes, or images, inspect them in the viewer, analyze repeated PYQ topics, and ask grounded questions with source citations.
              </p>
              <p>
                <strong>4. AI Learning Assistant:</strong> Switch between Beginner, Exam, and Deep Learning modes directly from any study block.
              </p>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#172554] rounded-lg"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
