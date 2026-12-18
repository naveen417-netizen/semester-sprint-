import { ArrowRight, BookOpen, Calendar, FolderArchive, RefreshCw, BarChart3, Sparkles } from 'lucide-react';
import { useState } from 'react';

interface LandingPageProps {
  hasExistingWorkspace: boolean;
  onGetStarted: () => void;
  onOpenDashboard: () => void;
  onLoadDemo: () => Promise<void>;
}

export function LandingPage({
  hasExistingWorkspace,
  onGetStarted,
  onOpenDashboard,
  onLoadDemo,
}: LandingPageProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [loadingDemo, setLoadingDemo] = useState(false);

  const handleDemo = async () => {
    setLoadingDemo(true);
    try {
      await onLoadDemo();
    } finally {
      setLoadingDemo(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] dark:bg-[#0B1120] text-[#172554] dark:text-slate-100 flex flex-col">
      {/* Three-Zone Top Bar Contract */}
      <header className="border-b border-[#172554]/10 dark:border-slate-800 bg-[#FAF9F6]/90 dark:bg-[#0B1120]/90 backdrop-blur-sm sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="text-lg font-extrabold tracking-tight text-[#172554] dark:text-white whitespace-nowrap shrink-0 flex items-center gap-2.5"
          >
            <span className="w-7 h-7 rounded-lg bg-[#172554] dark:bg-[#3157B7] text-white inline-flex items-center justify-center text-xs font-bold">
              S
            </span>
            <span>Semester Sprint</span>
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#172554]/75 dark:text-slate-300">
            <a href="#features" className="hover:text-[#3157B7] dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Planner
            </a>
            <a href="#rescue" className="hover:text-[#3157B7] dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Study Recovery
            </a>
            <a href="#library" className="hover:text-[#3157B7] dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Academic Library
            </a>
            <a href="#analytics" className="hover:text-[#3157B7] dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Analytics
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={hasExistingWorkspace ? onOpenDashboard : onGetStarted}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#3157B7] hover:bg-[#172554] rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3157B7]"
            >
              {hasExistingWorkspace ? 'Open Workspace' : 'Get Started'}
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main id="top" className="flex-1">
        <section className="max-w-6xl mx-auto px-6 py-14 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-sm font-medium text-[#5546B8] dark:text-[#A5B4FC] mb-3">
                Semester Sprint · Plan smarter. Learn better. Finish stronger.
              </p>
              <h1
                className="font-bold tracking-tight text-[#172554] dark:text-white leading-[1.12] mb-5 max-w-xl"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)', textWrap: 'balance' }}
              >
                Take control of your semester.
              </h1>
              <p className="text-base sm:text-lg text-[#172554]/75 dark:text-slate-300 leading-relaxed mb-8 max-w-xl">
                Your academic journey, organized intelligently. Plan your study sessions, understand difficult topics and keep all your learning materials in one place.
              </p>

              <div className="flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={onGetStarted}
                  className="px-6 py-3 text-sm font-semibold text-white bg-[#3157B7] hover:bg-[#172554] rounded-lg transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3157B7]"
                >
                  <span>Get Started</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>

                <a
                  href="#features"
                  className="px-5 py-3 text-sm font-semibold text-[#172554] dark:text-slate-100 bg-white dark:bg-slate-900 border border-[#172554]/15 dark:border-slate-700 hover:border-[#3157B7] rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  Explore Features
                </a>

                <button
                  type="button"
                  onClick={handleDemo}
                  disabled={loadingDemo}
                  className="px-4 py-3 text-sm font-medium text-[#5546B8] dark:text-[#C4B5FD] hover:underline whitespace-nowrap shrink-0 disabled:opacity-60"
                >
                  {loadingDemo ? 'Loading Demo...' : hasExistingWorkspace ? 'Resume Live Demo' : 'Launch Demo Workspace'}
                </button>
              </div>
            </div>

            <div className="lg:col-span-6 flex">
              <div className="w-full rounded-2xl overflow-hidden border border-[#172554]/10 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-center">
                {!imgFailed ? (
                  <img
                    src="/src/assets/images/hero_open_book_1797605929382.jpg"
                    alt="Minimalist illustration of an open academic textbook with geometric drafting lines, compass divider, and fountain pen"
                    referrerPolicy="no-referrer"
                    onError={() => setImgFailed(true)}
                    className="w-full h-full object-cover min-h-[280px] max-h-[430px]"
                  />
                ) : (
                  <div className="w-full min-h-[300px] p-10 bg-gradient-to-br from-[#EAE7FF] via-[#FAF9F6] to-[#D9F0EC] flex flex-col items-center justify-center text-center">
                    <BookOpen className="w-14 h-14 text-[#172554] mb-4" aria-hidden="true" />
                    <p className="font-display font-bold text-lg text-[#172554]">Academic Workspace</p>
                    <p className="text-sm text-[#172554]/70 mt-1">Structured planning, notes, and recovery</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Concise Feature Overview */}
        <section id="features" className="border-t border-[#172554]/10 dark:border-slate-800 bg-white dark:bg-slate-900/60">
          <div className="max-w-6xl mx-auto px-6 py-14">
            <div className="max-w-2xl mb-10">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#172554] dark:text-white mb-2.5">
                Five focused workspaces built for how students actually study
              </h2>
              <p className="text-sm sm:text-base text-[#172554]/70 dark:text-slate-300">
                Built around real college timetables, syllabus units, prerequisite topics, and private study archives.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-6 gap-5">
              {/* Intelligent study planning */}
              <div className="md:col-span-3 p-6 rounded-xl bg-[#FAF9F6] dark:bg-slate-900 border border-[#172554]/10 dark:border-slate-800">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-9 h-9 rounded-lg bg-[#EAE7FF] dark:bg-[#5546B8]/25 text-[#5546B8] dark:text-[#C4B5FD] flex items-center justify-center shrink-0">
                    <Calendar className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <h3 className="text-base font-bold text-[#172554] dark:text-white">
                    01. Intelligent Study Planning
                  </h3>
                </div>
                <p className="text-sm text-[#172554]/75 dark:text-slate-300 leading-relaxed">
                  Turns your college timetable, exam calendar, weak subjects, and topic prerequisites into non-overlapping 25-minute blocks with built-in revision and buffer slots.
                </p>
              </div>

              {/* Smart study recovery */}
              <div id="rescue" className="md:col-span-3 p-6 rounded-xl bg-[#EAE7FF]/45 dark:bg-[#5546B8]/15 border border-[#5546B8]/20 dark:border-[#5546B8]/40">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-9 h-9 rounded-lg bg-[#172554] text-white flex items-center justify-center shrink-0">
                    <RefreshCw className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <h3 className="text-base font-bold text-[#172554] dark:text-white">
                    02. RESCUE — Smart Study Recovery
                  </h3>
                </div>
                <p className="text-sm text-[#172554]/80 dark:text-slate-200 leading-relaxed">
                  Missed a session? RESCUE inspects topic prerequisites—such as reviewing Java Inheritance before Polymorphism—and proposes a balanced schedule without overloading tomorrow.
                </p>
              </div>

              {/* AI-powered learning */}
              <div className="md:col-span-2 p-6 rounded-xl bg-[#FAF9F6] dark:bg-slate-900 border border-[#172554]/10 dark:border-slate-800">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-9 h-9 rounded-lg bg-[#D9F0EC] dark:bg-teal-900/40 text-[#0F766E] dark:text-teal-300 flex items-center justify-center shrink-0">
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <h3 className="text-base font-bold text-[#172554] dark:text-white">
                    03. AI Learning Assistant
                  </h3>
                </div>
                <p className="text-sm text-[#172554]/75 dark:text-slate-300 leading-relaxed">
                  Switch between Beginner, Exam, and Deep Learning modes to generate structured answers, flashcards, and practice quizzes tailored to each subject.
                </p>
              </div>

              {/* Personal academic library */}
              <div id="library" className="md:col-span-2 p-6 rounded-xl bg-[#FAF9F6] dark:bg-slate-900 border border-[#172554]/10 dark:border-slate-800">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-9 h-9 rounded-lg bg-[#F4E5C5] dark:bg-amber-900/40 text-[#92400E] dark:text-amber-300 flex items-center justify-center shrink-0">
                    <FolderArchive className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <h3 className="text-base font-bold text-[#172554] dark:text-white">
                    04. Personal Academic Library
                  </h3>
                </div>
                <p className="text-sm text-[#172554]/75 dark:text-slate-300 leading-relaxed">
                  Upload private notes and previous-year papers, preview PDFs in-app, analyze repeated PYQ topics, and run grounded Ask My Notes queries with citations.
                </p>
              </div>

              {/* Progress analytics */}
              <div id="analytics" className="md:col-span-2 p-6 rounded-xl bg-[#FAF9F6] dark:bg-slate-900 border border-[#172554]/10 dark:border-slate-800">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-9 h-9 rounded-lg bg-[#EAE7FF] dark:bg-indigo-950 text-[#3157B7] dark:text-blue-300 flex items-center justify-center shrink-0">
                    <BarChart3 className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <h3 className="text-base font-bold text-[#172554] dark:text-white">
                    05. Progress Analytics
                  </h3>
                </div>
                <p className="text-sm text-[#172554]/75 dark:text-slate-300 leading-relaxed">
                  Track syllabus completion by unit, study consistency across the week, and upcoming exam readiness—with printable reports and CSV timetable exports.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#172554]/10 dark:border-slate-800 py-6 px-6">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#172554]/60 dark:text-slate-400">
          <span>Semester Sprint · Plan smarter. Learn better. Finish stronger.</span>
          <span>Local server workspace · Private uploaded documents</span>
        </div>
      </footer>
    </div>
  );
}
