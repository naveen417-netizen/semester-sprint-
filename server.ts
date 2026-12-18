import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import multer from 'multer';
import mammoth from 'mammoth';
import { createServer as createViteServer } from 'vite';
import type {
  AcademicDocument,
  DayOfWeek,
  DocumentCategory,
  ExtractedPyqItem,
} from './src/types/academic.ts';
import {
  createDemoDatabase,
  createEmptyDatabase,
  getDocumentRecord,
  loadDatabase,
  removeAllUploadedFiles,
  resolveSafeUploadPath,
  saveDatabase,
  toPublicWorkspaceState,
} from './server/storage.ts';
import {
  analyzePyqPapersWithAi,
  askMyNotesWithAi,
  extractSyllabusWithAi,
  formatGeminiError,
  generateRescuePlanWithAi,
  generateStudyPlanWithAi,
  runAiLearningAssistant,
} from './server/geminiService.ts';

const ALLOWED_EXTENSIONS = new Set(['pdf', 'docx', 'doc', 'txt', 'jpg', 'jpeg', 'png']);
const MAX_FILE_BYTES = 20 * 1024 * 1024; // 20 MB

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_BYTES },
});

function getCurrentWeekDates(): Record<DayOfWeek, string> {
  const now = new Date();
  const dayIndex = now.getDay();
  const diffToMonday = dayIndex === 0 ? -6 : 1 - dayIndex;
  const monday = new Date(now);
  monday.setDate(now.getDate() + diffToMonday);
  const days: DayOfWeek[] = [
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
    'Sunday',
  ];
  const result = {} as Record<DayOfWeek, string>;
  days.forEach((d, i) => {
    const dt = new Date(monday);
    dt.setDate(monday.getDate() + i);
    result[d] = dt.toISOString().slice(0, 10);
  });
  return result;
}

async function extractTextFromBuffer(buffer: Buffer, ext: string): Promise<string | undefined> {
  if (ext === 'txt') {
    return buffer.toString('utf8');
  }
  if (ext === 'docx') {
    try {
      const result = await mammoth.extractRawText({ buffer });
      return result.value;
    } catch {
      return undefined;
    }
  }
  return undefined;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  // Ensure initial DB exists
  loadDatabase();

  // Workspace State API
  app.get('/api/state', (_req, res) => {
    const db = loadDatabase();
    res.json(toPublicWorkspaceState(db));
  });

  app.put('/api/state', (req, res) => {
    const current = loadDatabase();
    const body = req.body as Partial<ReturnType<typeof toPublicWorkspaceState>>;
    const updated = {
      ...current,
      profile: body.profile ?? current.profile,
      subjects: Array.isArray(body.subjects) ? body.subjects : current.subjects,
      timetable: Array.isArray(body.timetable) ? body.timetable : current.timetable,
      exams: Array.isArray(body.exams) ? body.exams : current.exams,
      sessions: Array.isArray(body.sessions) ? body.sessions : current.sessions,
      folders: Array.isArray(body.folders) ? body.folders : current.folders,
      extractedQuestions: Array.isArray(body.extractedQuestions)
        ? body.extractedQuestions
        : current.extractedQuestions,
    };
    saveDatabase(updated);
    res.json(toPublicWorkspaceState(updated));
  });

  app.post('/api/demo/reset', (_req, res) => {
    removeAllUploadedFiles();
    const demo = createDemoDatabase();
    saveDatabase(demo);
    res.json(toPublicWorkspaceState(demo));
  });

  app.post('/api/workspace/clear', (_req, res) => {
    removeAllUploadedFiles();
    const empty = createEmptyDatabase();
    saveDatabase(empty);
    res.json(toPublicWorkspaceState(empty));
  });

  // Document Upload & Private Management API
  app.post('/api/documents/upload', upload.array('files', 10), async (req, res) => {
    try {
      const files = (req.files as Express.Multer.File[]) || [];
      if (files.length === 0) {
        res.status(400).json({ error: 'No files provided.' });
        return;
      }

      const db = loadDatabase();
      const subjectId = String(req.body.subjectId || '');
      const subject = db.subjects.find((s) => s.id === subjectId);
      const unitName = String(req.body.unitName || 'General');
      const topicName = String(req.body.topicName || 'General');
      const academicYear = String(req.body.academicYear || '2025-26');
      const category = (String(req.body.category || 'Personal Notes') as DocumentCategory);
      const examType = req.body.examType ? String(req.body.examType) : undefined;
      const description = String(req.body.description || '');
      const customTitle = req.body.title ? String(req.body.title).trim() : '';

      const created: AcademicDocument[] = [];

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const ext = path.extname(file.originalname).replace('.', '').toLowerCase();
        if (!ALLOWED_EXTENSIONS.has(ext)) {
          res.status(400).json({
            error: `Unsupported file type ".${ext}". Allowed: PDF, DOCX, DOC, TXT, JPG, PNG.`,
          });
          return;
        }

        const id = `doc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const storedFilename = `${id}.${ext}`;
        const targetPath = resolveSafeUploadPath(storedFilename);
        fs.writeFileSync(targetPath, file.buffer);

        const extractedText = await extractTextFromBuffer(file.buffer, ext);
        const title =
          files.length === 1 && customTitle
            ? customTitle
            : path.basename(file.originalname, path.extname(file.originalname));

        const record = {
          id,
          title,
          originalFilename: file.originalname,
          storedFilename,
          mimeType: file.mimetype || 'application/octet-stream',
          extension: ext,
          sizeBytes: file.size,
          subjectId: subject?.id || subjectId || 'general',
          subjectName: subject?.name || String(req.body.subjectName || 'General'),
          unitName,
          topicName,
          academicYear,
          category,
          examType,
          description,
          favourite: false,
          uploadedAt: new Date().toISOString(),
          extractedText,
          pageCountEstimate: extractedText
            ? Math.max(1, Math.ceil(extractedText.length / 2200))
            : undefined,
          isSampleDemo: false,
        };

        db.documents.unshift(record);
        const { storedFilename: _omit, ...pub } = record;
        created.push(pub);
      }

      saveDatabase(db);
      res.status(201).json({ documents: created, state: toPublicWorkspaceState(db) });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Upload failed.' });
    }
  });

  app.post('/api/documents/:id/replace', upload.single('file'), async (req, res) => {
    try {
      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'Replacement file required.' });
        return;
      }
      const ext = path.extname(file.originalname).replace('.', '').toLowerCase();
      if (!ALLOWED_EXTENSIONS.has(ext)) {
        res.status(400).json({ error: `Unsupported file type ".${ext}".` });
        return;
      }

      const db = loadDatabase();
      const idx = db.documents.findIndex((d) => d.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Document not found.' });
        return;
      }

      const prev = db.documents[idx];
      try {
        const oldPath = resolveSafeUploadPath(prev.storedFilename);
        if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
      } catch {
        // ignore missing old file
      }

      const newStoredFilename = `${prev.id}-${Date.now()}.${ext}`;
      fs.writeFileSync(resolveSafeUploadPath(newStoredFilename), file.buffer);
      const extractedText = await extractTextFromBuffer(file.buffer, ext);

      db.documents[idx] = {
        ...prev,
        originalFilename: file.originalname,
        storedFilename: newStoredFilename,
        mimeType: file.mimetype || 'application/octet-stream',
        extension: ext,
        sizeBytes: file.size,
        uploadedAt: new Date().toISOString(),
        extractedText,
        isSampleDemo: false,
      };
      saveDatabase(db);
      res.json(toPublicWorkspaceState(db));
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Replace failed.' });
    }
  });

  app.get('/api/documents/:id/content', (req, res) => {
    const doc = getDocumentRecord(req.params.id);
    if (!doc) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }
    const filePath = resolveSafeUploadPath(doc.storedFilename);
    if (!fs.existsSync(filePath)) {
      res.status(404).json({ error: 'Document file missing on disk.' });
      return;
    }
    const download = req.query.download === '1';
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Type', doc.mimeType || 'application/octet-stream');
    res.setHeader(
      'Content-Disposition',
      `${download ? 'attachment' : 'inline'}; filename="${doc.originalFilename.replace(/"/g, '')}"`
    );
    fs.createReadStream(filePath).pipe(res);
  });

  app.patch('/api/documents/:id', (req, res) => {
    const db = loadDatabase();
    const idx = db.documents.findIndex((d) => d.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }
    const patch = req.body as Partial<AcademicDocument>;
    const current = db.documents[idx];
    db.documents[idx] = {
      ...current,
      title: typeof patch.title === 'string' ? patch.title : current.title,
      subjectId: typeof patch.subjectId === 'string' ? patch.subjectId : current.subjectId,
      subjectName: typeof patch.subjectName === 'string' ? patch.subjectName : current.subjectName,
      unitName: typeof patch.unitName === 'string' ? patch.unitName : current.unitName,
      topicName: typeof patch.topicName === 'string' ? patch.topicName : current.topicName,
      academicYear: typeof patch.academicYear === 'string' ? patch.academicYear : current.academicYear,
      category: patch.category ?? current.category,
      examType: typeof patch.examType === 'string' ? patch.examType : current.examType,
      description: typeof patch.description === 'string' ? patch.description : current.description,
      favourite: typeof patch.favourite === 'boolean' ? patch.favourite : current.favourite,
    };
    saveDatabase(db);
    res.json(toPublicWorkspaceState(db));
  });

  app.delete('/api/documents/:id', (req, res) => {
    const db = loadDatabase();
    const idx = db.documents.findIndex((d) => d.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }
    const [removed] = db.documents.splice(idx, 1);
    try {
      const filePath = resolveSafeUploadPath(removed.storedFilename);
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    } catch {
      // ignore
    }
    db.extractedQuestions = db.extractedQuestions.filter((q) => q.documentId !== removed.id);
    saveDatabase(db);
    res.json(toPublicWorkspaceState(db));
  });

  // AI Endpoints (Server-Side Gemini API)
  app.post('/api/ai/extract-syllabus', upload.single('file'), async (req, res) => {
    try {
      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'Please upload a syllabus file (PDF, DOCX, or TXT).' });
        return;
      }
      const ext = path.extname(file.originalname).replace('.', '').toLowerCase();
      if (!['pdf', 'docx', 'txt', 'jpg', 'jpeg', 'png'].includes(ext)) {
        res.status(400).json({ error: 'Unsupported syllabus file format.' });
        return;
      }
      const extractedText = await extractTextFromBuffer(file.buffer, ext);
      const parsed = await extractSyllabusWithAi({
        buffer: file.buffer,
        mimeType: file.mimetype || (ext === 'pdf' ? 'application/pdf' : 'text/plain'),
        filename: file.originalname,
        extractedText,
      });
      res.json(parsed);
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/ai/generate-plan', async (_req, res) => {
    try {
      const db = loadDatabase();
      if (db.subjects.length === 0) {
        res.status(400).json({ error: 'Add at least one subject before generating a study plan.' });
        return;
      }
      const weekDates = getCurrentWeekDates();
      const generated = await generateStudyPlanWithAi({
        profile: db.profile,
        subjects: db.subjects,
        timetable: db.timetable,
        exams: db.exams,
        weekDates,
      });

      const completedKept = db.sessions.filter((s) => s.status === 'completed');
      db.sessions = [...completedKept, ...generated];
      saveDatabase(db);
      res.json({ state: toPublicWorkspaceState(db), generatedCount: generated.length });
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/ai/rescue', async (req, res) => {
    try {
      const db = loadDatabase();
      const { missedSessionIds, mode, preferredDate, maxExtraMinutesPerDay } = req.body as {
        missedSessionIds?: string[];
        mode?: 'auto' | 'select_date' | 'adjust_workload';
        preferredDate?: string;
        maxExtraMinutesPerDay?: number;
      };

      const targetMissed =
        Array.isArray(missedSessionIds) && missedSessionIds.length > 0
          ? missedSessionIds
          : db.sessions.filter((s) => s.status === 'missed').map((s) => s.id);

      if (targetMissed.length === 0) {
        res.status(400).json({ error: 'Select or mark at least one missed session to run RESCUE.' });
        return;
      }

      const proposal = await generateRescuePlanWithAi({
        profile: db.profile,
        subjects: db.subjects,
        timetable: db.timetable,
        exams: db.exams,
        sessions: db.sessions,
        missedSessionIds: targetMissed,
        mode: mode || 'auto',
        preferredDate,
        maxExtraMinutesPerDay,
        weekDates: getCurrentWeekDates(),
      });

      res.json(proposal);
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/ai/learn', async (req, res) => {
    try {
      const db = loadDatabase();
      const {
        question,
        subjectName,
        discipline,
        unitName,
        topicName,
        mode,
        action,
        history,
        documentIds,
      } = req.body as {
        question: string;
        subjectName: string;
        discipline: string;
        unitName: string;
        topicName: string;
        mode: 'Beginner' | 'Exam' | 'Deep Learning';
        action: 'explain' | 'notes' | 'practice' | 'flashcards' | 'quiz';
        history: Array<{ role: 'user' | 'assistant'; text: string }>;
        documentIds?: string[];
      };

      const attachedDocs = Array.isArray(documentIds)
        ? db.documents.filter((d) => documentIds.includes(d.id))
        : [];

      const result = await runAiLearningAssistant({
        question: question || `Help me with ${topicName}`,
        subjectName: subjectName || 'General Studies',
        discipline: discipline || 'Theory',
        unitName: unitName || 'Core Unit',
        topicName: topicName || 'Core Concept',
        mode: mode || 'Beginner',
        action: action || 'explain',
        history: Array.isArray(history) ? history : [],
        attachedDocs,
      });

      res.json(result);
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/ai/ask-notes', async (req, res) => {
    try {
      const db = loadDatabase();
      const { question, documentIds } = req.body as {
        question: string;
        documentIds: string[];
      };

      const docs = db.documents.filter((d) => Array.isArray(documentIds) && documentIds.includes(d.id));
      const result = await askMyNotesWithAi({
        question: question || 'Summarize the selected files.',
        docs,
      });
      res.json(result);
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/ai/analyze-pyq', async (req, res) => {
    try {
      const db = loadDatabase();
      const { documentIds, subjectId } = req.body as {
        documentIds: string[];
        subjectId?: string;
      };
      const docs = db.documents.filter((d) => Array.isArray(documentIds) && documentIds.includes(d.id));
      const result = await analyzePyqPapersWithAi({ docs });

      // Store extracted questions scoped to those docs
      const firstDoc = docs[0];
      const targetSubject =
        db.subjects.find((s) => s.id === (subjectId || firstDoc?.subjectId)) || db.subjects[0];

      const newItems: ExtractedPyqItem[] = result.extractedQuestions.map((q, idx) => {
        const matchedDoc =
          docs.find((d) => q.appearsInFilenames.includes(d.originalFilename)) || firstDoc;
        return {
          id: `pyq-ai-${Date.now()}-${idx}`,
          documentId: matchedDoc?.id || 'unknown',
          documentTitle: matchedDoc?.title || q.appearsInFilenames[0] || 'Uploaded Paper',
          subjectId: targetSubject?.id || matchedDoc?.subjectId || 'general',
          subjectName: targetSubject?.name || matchedDoc?.subjectName || 'General',
          unitName: q.unitName,
          topicName: q.topicName,
          academicYear: matchedDoc?.academicYear || 'Unknown',
          examType: matchedDoc?.examType || 'Examination',
          questionText: q.questionText,
          marks: q.marks,
          frequencyObserved: q.frequencyObserved,
          appearsInDocuments: q.appearsInFilenames,
        };
      });

      const docIdSet = new Set(docs.map((d) => d.id));
      db.extractedQuestions = [
        ...db.extractedQuestions.filter((q) => !docIdSet.has(q.documentId)),
        ...newItems,
      ];
      saveDatabase(db);

      res.json({
        papersAnalyzed: result.papersAnalyzed,
        extractedQuestions: newItems,
        state: toPublicWorkspaceState(db),
      });
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // Vite dev middleware vs Production static serving
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Semester Sprint server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
