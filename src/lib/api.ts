import type {
  AcademicDocument,
  RescueProposal,
  WorkspaceState,
} from '../types/academic';

async function handleJson<T>(res: Response): Promise<T> {
  const contentType = res.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');
  const data = isJson ? await res.json().catch(() => ({})) : {};
  if (!res.ok) {
    const serverMessage = (data as { error?: string }).error;
    throw new Error(
      serverMessage ||
        `API request failed (${res.status} ${res.statusText || 'Error'}) at ${res.url || 'server'}`
    );
  }
  if (!isJson) {
    throw new Error(
      `Unexpected response format from server (expected JSON). Ensure /api routes are deployed properly.`
    );
  }
  return data as T;
}

export async function fetchWorkspaceState(): Promise<WorkspaceState> {
  const res = await fetch('/api/state');
  return handleJson<WorkspaceState>(res);
}

export async function saveWorkspaceState(
  partial: Partial<WorkspaceState>
): Promise<WorkspaceState> {
  const res = await fetch('/api/state', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(partial),
  });
  return handleJson<WorkspaceState>(res);
}

export async function resetToDemoWorkspace(): Promise<WorkspaceState> {
  const res = await fetch('/api/demo/reset', { method: 'POST' });
  return handleJson<WorkspaceState>(res);
}

export async function clearWorkspaceData(): Promise<WorkspaceState> {
  const res = await fetch('/api/workspace/clear', { method: 'POST' });
  return handleJson<WorkspaceState>(res);
}

export async function uploadDocuments(formData: FormData): Promise<{
  documents: AcademicDocument[];
  state: WorkspaceState;
}> {
  const res = await fetch('/api/documents/upload', {
    method: 'POST',
    body: formData,
  });
  return handleJson(res);
}

export async function replaceDocumentFile(id: string, file: File): Promise<WorkspaceState> {
  const fd = new FormData();
  fd.append('file', file);
  const res = await fetch(`/api/documents/${encodeURIComponent(id)}/replace`, {
    method: 'POST',
    body: fd,
  });
  return handleJson<WorkspaceState>(res);
}

export async function updateDocumentMeta(
  id: string,
  patch: Partial<AcademicDocument>
): Promise<WorkspaceState> {
  const res = await fetch(`/api/documents/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  return handleJson<WorkspaceState>(res);
}

export async function deleteDocumentById(id: string): Promise<WorkspaceState> {
  const res = await fetch(`/api/documents/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  return handleJson<WorkspaceState>(res);
}

export async function extractSyllabusFile(file: File): Promise<{
  subjects: Array<{
    name: string;
    code: string;
    discipline: 'Programming' | 'Mathematics' | 'Theory' | 'Science';
    units: Array<{
      name: string;
      topics: Array<{
        name: string;
        difficulty: 'Easy' | 'Medium' | 'Hard';
        prerequisiteTopicNames?: string[];
        estimatedMinutes?: number;
      }>;
    }>;
  }>;
}> {
  const fd = new FormData();
  fd.append('file', file);
  const res = await fetch('/api/ai/extract-syllabus', {
    method: 'POST',
    body: fd,
  });
  return handleJson(res);
}

export async function generateAiStudyPlan(): Promise<{
  state: WorkspaceState;
  generatedCount: number;
}> {
  const res = await fetch('/api/ai/generate-plan', { method: 'POST' });
  return handleJson(res);
}

export async function requestRescuePlan(payload: {
  missedSessionIds: string[];
  mode: 'auto' | 'select_date' | 'adjust_workload';
  preferredDate?: string;
  maxExtraMinutesPerDay?: number;
}): Promise<RescueProposal> {
  const res = await fetch('/api/ai/rescue', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleJson<RescueProposal>(res);
}

export async function askAiAssistant(payload: {
  question: string;
  subjectName: string;
  discipline: string;
  unitName: string;
  topicName: string;
  mode: 'Beginner' | 'Exam' | 'Deep Learning';
  action: 'explain' | 'notes' | 'practice' | 'flashcards' | 'quiz';
  history: Array<{ role: 'user' | 'assistant'; text: string }>;
  documentIds: string[];
}): Promise<{ answer: string; usedDocuments: string[] }> {
  const res = await fetch('/api/ai/learn', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleJson(res);
}

export async function askMyNotes(payload: {
  question: string;
  documentIds: string[];
}): Promise<{
  answer: string;
  groundedInFiles: boolean;
  citations: Array<{ filename: string; pageOrSection: string; excerpt: string }>;
}> {
  const res = await fetch('/api/ai/ask-notes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleJson(res);
}

export async function analyzePyqPapers(payload: {
  documentIds: string[];
  subjectId?: string;
}): Promise<{
  papersAnalyzed: number;
  extractedQuestions: WorkspaceState['extractedQuestions'];
  state: WorkspaceState;
}> {
  const res = await fetch('/api/ai/analyze-pyq', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleJson(res);
}
