import { useEffect, useState } from 'react';
import {
  BookOpen,
  FileText,
  HelpCircle,
  Layers,
  Loader2,
  Printer,
  Send,
  Sparkles,
} from 'lucide-react';
import type { StudySession, WorkspaceState } from '../types/academic';
import { askAiAssistant } from '../lib/api';
import { printCurrentView } from '../lib/exports';

interface AiLearningViewProps {
  workspace: WorkspaceState;
  initialContext?: {
    subjectId?: string;
    subjectName?: string;
    unitName?: string;
    topicName?: string;
  } | null;
  onConsumeContext?: () => void;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  usedDocuments?: string[];
  mode?: string;
}

export function AiLearningView({
  workspace,
  initialContext,
  onConsumeContext,
}: AiLearningViewProps) {
  const firstSub = workspace.subjects[0];
  const [subjectId, setSubjectId] = useState(initialContext?.subjectId || firstSub?.id || '');
  const activeSubject = workspace.subjects.find((s) => s.id === subjectId) || firstSub;

  const [unitName, setUnitName] = useState(
    initialContext?.unitName || activeSubject?.units[0]?.name || ''
  );
  const activeUnit =
    activeSubject?.units.find((u) => u.name === unitName) || activeSubject?.units[0];

  const [topicName, setTopicName] = useState(
    initialContext?.topicName || activeUnit?.topics[0]?.name || ''
  );

  const [mode, setMode] = useState<'Beginner' | 'Exam' | 'Deep Learning'>('Beginner');
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialContext) {
      if (initialContext.subjectId) setSubjectId(initialContext.subjectId);
      if (initialContext.unitName) setUnitName(initialContext.unitName);
      if (initialContext.topicName) setTopicName(initialContext.topicName);
      onConsumeContext?.();
    }
  }, [initialContext, onConsumeContext]);

  const subjectDocs = workspace.documents.filter(
    (d) => !activeSubject || d.subjectId === activeSubject.id
  );

  const runAction = async (
    action: 'explain' | 'notes' | 'practice' | 'flashcards' | 'quiz',
    customPrompt?: string
  ) => {
    const promptText =
      customPrompt?.trim() ||
      (action === 'explain'
        ? `Explain "${topicName || activeUnit?.name || activeSubject?.name}" clearly.`
        : action === 'notes'
          ? `Create structured revision notes for "${topicName}".`
          : action === 'practice'
            ? `Give me progressive practice questions on "${topicName}".`
            : action === 'flashcards'
              ? `Create flashcards for "${topicName}".`
              : `Generate a 5-question self-check quiz on "${topicName}".`);

    const userMsg: ChatMessage = {
      id: `msg-u-${Date.now()}`,
      role: 'user',
      text: promptText,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setQuestion('');
    setLoading(true);
    setError(null);

    try {
      const res = await askAiAssistant({
        question: promptText,
        subjectName: activeSubject?.name || 'General',
        discipline: activeSubject?.discipline || 'Theory',
        unitName: unitName || activeUnit?.name || 'Core Unit',
        topicName: topicName || 'Core Topic',
        mode,
        action,
        history: messages.map((m) => ({ role: m.role, text: m.text })),
        documentIds: selectedDocIds,
      });

      setMessages((prev) => [
        ...prev,
        {
          id: `msg-a-${Date.now()}`,
          role: 'assistant',
          text: res.answer,
          usedDocuments: res.usedDocuments,
          mode,
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach AI Learning Assistant.');
    } finally {
      setLoading(false);
    }
  };

  const toggleDoc = (id: string) => {
    setSelectedDocIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left Configuration Panel */}
      <aside className="lg:col-span-4 space-y-4 no-print">
        <div className="bg-white dark:bg-slate-900 border border-[#172554]/10 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div>
            <h2 className="text-base font-bold text-[#172554] dark:text-white">
              Topic & Explanation Mode
            </h2>
            <p className="text-xs text-[#172554]/65 dark:text-slate-400 mt-0.5">
              Tailors explanations to {activeSubject?.discipline || 'your subject'} and selected materials.
            </p>
          </div>

          <label className="block">
            <span className="text-xs font-semibold">Subject</span>
            <select
              value={activeSubject?.id || ''}
              onChange={(e) => {
                const sub = workspace.subjects.find((s) => s.id === e.target.value);
                setSubjectId(e.target.value);
                const firstU = sub?.units[0];
                setUnitName(firstU?.name || '');
                setTopicName(firstU?.topics[0]?.name || '');
              }}
              className="mt-1 w-full px-3 py-2 text-xs rounded-lg border border-[#172554]/15 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800"
            >
              {workspace.subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} · {s.name} ({s.discipline})
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-xs font-semibold">Unit</span>
            <select
              value={unitName}
              onChange={(e) => {
                setUnitName(e.target.value);
                const u = activeSubject?.units.find((un) => un.name === e.target.value);
                setTopicName(u?.topics[0]?.name || '');
              }}
              className="mt-1 w-full px-3 py-2 text-xs rounded-lg border border-[#172554]/15 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800"
            >
              {(activeSubject?.units || []).map((u) => (
                <option key={u.id} value={u.name}>
                  {u.name}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-xs font-semibold">Topic</span>
            <input
              type="text"
              value={topicName}
              onChange={(e) => setTopicName(e.target.value)}
              list="topic-suggestions"
              placeholder="Enter or pick a topic"
              className="mt-1 w-full px-3 py-2 text-xs rounded-lg border border-[#172554]/15 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800"
            />
            <datalist id="topic-suggestions">
              {(activeUnit?.topics || []).map((t) => (
                <option key={t.id} value={t.name} />
              ))}
            </datalist>
          </label>

          <div>
            <span className="block text-xs font-semibold mb-2">Explanation Mode</span>
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-lg bg-[#FAF9F6] dark:bg-slate-800 border border-[#172554]/10 dark:border-slate-700">
              {(['Beginner', 'Exam', 'Deep Learning'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={`py-1.5 px-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    mode === m
                      ? 'bg-[#172554] text-white'
                      : 'text-[#172554]/70 dark:text-slate-300'
                  }`}
                >
                  {m === 'Deep Learning' ? 'Deep' : m}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-[#172554]/65 dark:text-slate-400 mt-1.5">
              {mode === 'Beginner'
                ? 'Simple English with approachable examples.'
                : mode === 'Exam'
                  ? 'Structured university exam format with headings and diagrams.'
                  : 'Detailed technical mechanisms, edge cases, and applications.'}
            </p>
          </div>
        </div>

        {/* Attach Library Materials */}
        <div className="bg-white dark:bg-slate-900 border border-[#172554]/10 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs font-bold text-[#172554] dark:text-white mb-2">
            Use Uploaded Library Materials ({selectedDocIds.length} attached)
          </div>
          {subjectDocs.length === 0 ? (
            <p className="text-xs text-[#172554]/60 dark:text-slate-400">
              No uploaded files for this subject yet. Upload notes in My Library to include them here.
            </p>
          ) : (
            <div className="space-y-1.5 max-h-44 overflow-y-auto">
              {subjectDocs.map((doc) => (
                <label
                  key={doc.id}
                  className="flex items-start gap-2 p-2 rounded-lg hover:bg-[#FAF9F6] dark:hover:bg-slate-800 cursor-pointer text-xs"
                >
                  <input
                    type="checkbox"
                    checked={selectedDocIds.includes(doc.id)}
                    onChange={() => toggleDoc(doc.id)}
                    className="mt-0.5 rounded border-[#3157B7]"
                  />
                  <div className="min-w-0">
                    <div className="font-semibold truncate">{doc.title}</div>
                    <div className="text-[11px] text-[#172554]/60 dark:text-slate-400">
                      {doc.category} · {doc.extension.toUpperCase()}
                    </div>
                  </div>
                </label>
              ))}
            </div>
          )}
        </div>
      </aside>

      {/* Main Learning Workspace */}
      <section className="lg:col-span-8 bg-white dark:bg-slate-900 border border-[#172554]/10 dark:border-slate-800 rounded-xl flex flex-col min-h-[620px]">
        {/* Study Action Toolbar */}
        <div className="p-4 border-b border-[#172554]/10 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 no-print">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={() => runAction('explain')}
              className="px-3 py-1.5 text-xs font-semibold bg-[#EAE7FF]/75 dark:bg-[#5546B8]/30 text-[#172554] dark:text-white rounded-lg inline-flex items-center gap-1.5 hover:bg-[#EAE7FF]"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Explain Topic</span>
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => runAction('notes')}
              className="px-3 py-1.5 text-xs font-semibold bg-[#FAF9F6] dark:bg-slate-800 border border-[#172554]/12 dark:border-slate-700 rounded-lg inline-flex items-center gap-1.5 hover:border-[#3157B7]"
            >
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Generate Notes</span>
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => runAction('practice')}
              className="px-3 py-1.5 text-xs font-semibold bg-[#FAF9F6] dark:bg-slate-800 border border-[#172554]/12 dark:border-slate-700 rounded-lg inline-flex items-center gap-1.5 hover:border-[#3157B7]"
            >
              <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Practice Questions</span>
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => runAction('flashcards')}
              className="px-3 py-1.5 text-xs font-semibold bg-[#FAF9F6] dark:bg-slate-800 border border-[#172554]/12 dark:border-slate-700 rounded-lg inline-flex items-center gap-1.5 hover:border-[#3157B7]"
            >
              <Layers className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Flashcards</span>
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => runAction('quiz')}
              className="px-3 py-1.5 text-xs font-semibold bg-[#FAF9F6] dark:bg-slate-800 border border-[#172554]/12 dark:border-slate-700 rounded-lg inline-flex items-center gap-1.5 hover:border-[#3157B7]"
            >
              <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Generate Quiz</span>
            </button>
          </div>

          {messages.length > 0 && (
            <button
              type="button"
              onClick={printCurrentView}
              className="px-3 py-1.5 text-xs font-semibold text-[#172554]/75 dark:text-slate-300 border border-[#172554]/15 dark:border-slate-700 rounded-lg inline-flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Print Notes</span>
            </button>
          )}
        </div>

        {/* Messages Area */}
        <div className="flex-1 p-5 overflow-y-auto space-y-4">
          {messages.length === 0 && (
            <div className="h-full flex flex-col items-center justify-center text-center py-12 px-4">
              <div className="w-12 h-12 rounded-xl bg-[#EAE7FF] dark:bg-[#5546B8]/25 text-[#5546B8] dark:text-[#C4B5FD] flex items-center justify-center mb-3">
                <BookOpen className="w-6 h-6" aria-hidden="true" />
              </div>
              <h3 className="text-base font-bold text-[#172554] dark:text-white">
                Ready to study {topicName || activeSubject?.name || 'your topic'}
              </h3>
              <p className="text-sm text-[#172554]/65 dark:text-slate-400 max-w-md mt-1">
                Pick an action above or ask any academic question below. AI explanations are clearly separated from your uploaded document excerpts.
              </p>
            </div>
          )}

          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`rounded-xl p-4 ${
                msg.role === 'user'
                  ? 'bg-[#172554] text-white ml-auto max-w-xl'
                  : 'bg-[#FAF9F6] dark:bg-slate-800/70 border border-[#172554]/10 dark:border-slate-700 text-[#172554] dark:text-slate-100'
              }`}
            >
              {msg.role === 'assistant' && (
                <div className="text-[11px] font-semibold text-[#5546B8] dark:text-[#C4B5FD] mb-2">
                  {msg.mode} Mode ·{' '}
                  {msg.usedDocuments && msg.usedDocuments.length > 0
                    ? `Referenced files: ${msg.usedDocuments.join(', ')}`
                    : 'AI Academic Explanation (no library files attached)'}
                </div>
              )}
              <div className="text-sm leading-relaxed whitespace-pre-wrap">{msg.text}</div>
            </div>
          ))}

          {loading && (
            <div className="p-4 rounded-xl bg-[#FAF9F6] dark:bg-slate-800/60 border border-[#172554]/10 dark:border-slate-700 inline-flex items-center gap-2 text-xs text-[#172554]/75 dark:text-slate-300">
              <Loader2 className="w-4 h-4 animate-spin text-[#3157B7]" />
              <span>Preparing {mode} explanation...</span>
            </div>
          )}

          {error && (
            <div className="p-4 rounded-xl bg-[#FEE2E2] text-[#991B1B] text-sm border border-[#B91C1C]/20">
              {error}
            </div>
          )}
        </div>

        {/* Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!question.trim() || loading) return;
            runAction('explain', question);
          }}
          className="p-4 border-t border-[#172554]/10 dark:border-slate-800 flex items-center gap-2.5 no-print"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={`Ask about ${topicName || 'this topic'} in ${mode} mode...`}
            className="flex-1 px-4 py-2.5 text-sm rounded-lg border border-[#172554]/15 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800 focus:outline-none focus:border-[#3157B7]"
          />
          <button
            type="submit"
            disabled={loading || !question.trim()}
            className="px-4 py-2.5 text-sm font-semibold text-white bg-[#3157B7] hover:bg-[#172554] rounded-lg inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
            <span>Ask</span>
          </button>
        </form>
      </section>
    </div>
  );
}
