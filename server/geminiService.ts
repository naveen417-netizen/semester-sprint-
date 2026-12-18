import fs from 'node:fs';
import { GoogleGenAI } from '@google/genai';
import type {
  AcademicDocument,
  ExamItem,
  RescueProposal,
  StudentProfile,
  StudySession,
  SubjectItem,
  TimetableSlot,
} from '../src/types/academic.ts';
import { resolveSafeUploadPath } from './storage.ts';

function getAiClient(): GoogleGenAI {
  const key = process.env.GEMINI_API_KEY;
  if (!key || key === 'MY_GEMINI_API_KEY' || key.trim() === '') {
    const err = new Error(
      'Gemini AI is not configured. Please add GEMINI_API_KEY in the Settings > Secrets panel.'
    ) as Error & { statusCode?: number };
    err.statusCode = 503;
    throw err;
  }
  return new GoogleGenAI({
    apiKey: key,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export function formatGeminiError(error: unknown): { status: number; message: string } {
  if (error && typeof error === 'object' && 'statusCode' in error) {
    const statusCode = (error as { statusCode?: number }).statusCode || 500;
    return {
      status: statusCode,
      message: error instanceof Error ? error.message : 'AI request failed.',
    };
  }
  const msg = error instanceof Error ? error.message : String(error);
  if (msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      message: 'Invalid or unauthorized Gemini API key. Please check GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'AI rate limit reached. Please wait a moment and try again.',
    };
  }
  return { status: 500, message: msg || 'Unexpected AI service error.' };
}

export async function extractSyllabusWithAi(params: {
  buffer: Buffer;
  mimeType: string;
  filename: string;
  extractedText?: string;
}) {
  const ai = getAiClient();

  const contentBlocks: Array<
    | { type: 'document'; mime_type: string; data: string }
    | { type: 'image'; mime_type: string; data: string }
    | { type: 'text'; text: string }
  > = [];

  if (params.mimeType === 'application/pdf') {
    contentBlocks.push({
      type: 'document',
      mime_type: 'application/pdf',
      data: params.buffer.toString('base64'),
    });
  } else if (params.mimeType.startsWith('image/')) {
    contentBlocks.push({
      type: 'image',
      mime_type: params.mimeType,
      data: params.buffer.toString('base64'),
    });
  } else if (params.extractedText) {
    contentBlocks.push({
      type: 'text',
      text: `Syllabus file (${params.filename}):\n${params.extractedText.slice(0, 40000)}`,
    });
  } else {
    throw new Error('Unsupported syllabus file format for automatic extraction.');
  }

  contentBlocks.push({
    type: 'text',
    text: 'Extract all academic subjects, course codes, units, and topics from this syllabus document. Identify whether each subject is Programming, Mathematics, Theory, or Science, and assign topic difficulty (Easy, Medium, Hard) plus likely prerequisite topic names if evident.',
  });

  const interaction = await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    input: contentBlocks,
    system_instruction:
      'You are an academic syllabus parser. Only extract subjects, units, and topics genuinely present in the uploaded syllabus. Do not invent chapters not supported by the source.',
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          subjects: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                code: { type: 'string' },
                discipline: {
                  type: 'string',
                  enum: ['Programming', 'Mathematics', 'Theory', 'Science'],
                },
                units: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      name: { type: 'string' },
                      topics: {
                        type: 'array',
                        items: {
                          type: 'object',
                          properties: {
                            name: { type: 'string' },
                            difficulty: { type: 'string', enum: ['Easy', 'Medium', 'Hard'] },
                            prerequisiteTopicNames: {
                              type: 'array',
                              items: { type: 'string' },
                            },
                            estimatedMinutes: { type: 'integer' },
                          },
                          required: ['name', 'difficulty'],
                        },
                      },
                    },
                    required: ['name', 'topics'],
                  },
                },
              },
              required: ['name', 'code', 'discipline', 'units'],
            },
          },
        },
        required: ['subjects'],
      },
    },
  });

  const raw = interaction.output_text?.trim() || '{"subjects":[]}';
  return JSON.parse(raw) as {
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
  };
}

export async function generateStudyPlanWithAi(params: {
  profile: StudentProfile;
  subjects: SubjectItem[];
  timetable: TimetableSlot[];
  exams: ExamItem[];
  weekDates: Record<string, string>;
}): Promise<StudySession[]> {
  const ai = getAiClient();

  const prompt = JSON.stringify({
    studentProfile: {
      semester: params.profile.semester,
      availableStudyHoursPerDay: params.profile.availableStudyHoursPerDay,
      preferredStudyTiming: params.profile.preferredStudyTiming,
      academicTarget: params.profile.academicTarget,
    },
    weekDates: params.weekDates,
    collegeTimetableBlockedSlots: params.timetable,
    upcomingExams: params.exams,
    subjectsAndRemainingTopics: params.subjects.map((s) => ({
      id: s.id,
      name: s.name,
      isWeak: s.isWeak,
      units: s.units.map((u) => ({
        name: u.name,
        topics: u.topics
          .filter((t) => !t.completed)
          .map((t) => ({
            name: t.name,
            difficulty: t.difficulty,
            prerequisites: t.prerequisiteTopicNames || [],
          })),
      })),
    })),
  });

  const interaction = await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    input: `Create a realistic, non-overlapping weekly study timetable (Monday through Sunday) for this student:\n${prompt}`,
    system_instruction: [
      'You are an academic study planner.',
      'Rules:',
      '1. Never schedule a study session overlapping any collegeTimetableBlockedSlots on that day.',
      '2. Respect availableStudyHoursPerDay and preferredStudyTiming (Early Morning: 06:00-09:00, Afternoon: 13:00-17:00, Evening: 17:00-21:00, Late Night: 20:30-23:30).',
      '3. Use manageable 20 to 30 minute focused study blocks with short breaks between consecutive blocks.',
      '4. Schedule prerequisite topics BEFORE dependent topics.',
      '5. Prioritize weak subjects, harder topics, and subjects with closer exam dates.',
      '6. Include at least 2 revision or buffer sessions in the week.',
      '7. Match academicTarget: Pass (essential core & exam prep), Balanced (steady coverage + revision), High Performance (comprehensive depth + advanced practice).',
      '8. Use exact subjectId and subjectName values from the input.',
    ].join('\n'),
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          sessions: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                day: {
                  type: 'string',
                  enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
                },
                startTime: { type: 'string', description: '24-hour HH:mm format' },
                durationMinutes: { type: 'integer' },
                subjectId: { type: 'string' },
                subjectName: { type: 'string' },
                unitName: { type: 'string' },
                topicName: { type: 'string' },
                priority: { type: 'string', enum: ['High', 'Medium', 'Low'] },
                kind: { type: 'string', enum: ['study', 'revision', 'buffer', 'practice'] },
                notes: { type: 'string' },
              },
              required: [
                'day',
                'startTime',
                'durationMinutes',
                'subjectId',
                'subjectName',
                'unitName',
                'topicName',
                'priority',
                'kind',
              ],
            },
          },
        },
        required: ['sessions'],
      },
    },
  });

  const parsed = JSON.parse(interaction.output_text?.trim() || '{"sessions":[]}') as {
    sessions: Array<Omit<StudySession, 'id' | 'date' | 'status' | 'aiGenerated'>>;
  };

  return parsed.sessions.map((s, index) => ({
    ...s,
    id: `ai-ses-${Date.now()}-${index}`,
    date: params.weekDates[s.day] || new Date().toISOString().slice(0, 10),
    status: 'pending',
    aiGenerated: true,
  }));
}

export async function generateRescuePlanWithAi(params: {
  profile: StudentProfile;
  subjects: SubjectItem[];
  timetable: TimetableSlot[];
  exams: ExamItem[];
  sessions: StudySession[];
  missedSessionIds: string[];
  mode: 'auto' | 'select_date' | 'adjust_workload';
  preferredDate?: string;
  maxExtraMinutesPerDay?: number;
  weekDates: Record<string, string>;
}): Promise<RescueProposal> {
  const ai = getAiClient();

  const missedSessions = params.sessions.filter((s) => params.missedSessionIds.includes(s.id));

  const interaction = await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    input: JSON.stringify({
      recoveryMode: params.mode,
      preferredDate: params.preferredDate,
      maxExtraMinutesPerDay: params.maxExtraMinutesPerDay,
      weekDates: params.weekDates,
      studentAvailableHoursPerDay: params.profile.availableStudyHoursPerDay,
      collegeTimetableBlockedSlots: params.timetable,
      upcomingExams: params.exams,
      missedSessions,
      allCurrentSessions: params.sessions,
      topicPrerequisites: params.subjects.flatMap((s) =>
        s.units.flatMap((u) =>
          u.topics.map((t) => ({
            subjectName: s.name,
            topicName: t.name,
            prerequisites: t.prerequisiteTopicNames || [],
          }))
        )
      ),
    }),
    system_instruction: [
      'You are the RESCUE smart study recovery engine for Semester Sprint.',
      'Tone: Encouraging, calm, supportive. Never shame the student for missing work.',
      'Logic:',
      '1. Check prerequisite relationships. If a missed topic is a prerequisite for an upcoming session (e.g., Java Inheritance before Polymorphism), reschedule the missed prerequisite BEFORE the dependent session (and shift the dependent session if needed).',
      '2. Do NOT dump every missed task into tomorrow; distribute thoughtfully into buffer slots or open times without exceeding daily capacity or overlapping college classes.',
      '3. If recoveryMode is select_date, prioritize placing the recovered sessions on preferredDate while keeping prerequisites intact.',
      '4. If recoveryMode is adjust_workload, trim or convert lower-priority sessions into compact 20-minute blocks to keep daily workload realistic.',
      '5. Provide the complete updated proposedSessions list for the week, keeping completed sessions intact.',
      '6. Explain clearly what changed and why, plus any workload warnings.',
    ].join('\n'),
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          explanation: { type: 'string' },
          conflictWarnings: { type: 'array', items: { type: 'string' } },
          prerequisiteAdjustments: { type: 'array', items: { type: 'string' } },
          proposedSessions: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                day: {
                  type: 'string',
                  enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
                },
                date: { type: 'string' },
                startTime: { type: 'string' },
                durationMinutes: { type: 'integer' },
                subjectId: { type: 'string' },
                subjectName: { type: 'string' },
                unitName: { type: 'string' },
                topicName: { type: 'string' },
                priority: { type: 'string', enum: ['High', 'Medium', 'Low'] },
                status: { type: 'string', enum: ['pending', 'completed', 'missed'] },
                kind: { type: 'string', enum: ['study', 'revision', 'buffer', 'practice'] },
                notes: { type: 'string' },
              },
              required: [
                'day',
                'startTime',
                'durationMinutes',
                'subjectId',
                'subjectName',
                'unitName',
                'topicName',
                'priority',
                'status',
                'kind',
              ],
            },
          },
        },
        required: ['explanation', 'conflictWarnings', 'prerequisiteAdjustments', 'proposedSessions'],
      },
    },
  });

  const parsed = JSON.parse(interaction.output_text?.trim() || '{}') as {
    explanation?: string;
    conflictWarnings?: string[];
    prerequisiteAdjustments?: string[];
    proposedSessions?: StudySession[];
  };

  return {
    explanation: parsed.explanation || 'Schedule reorganized to keep prerequisites and exam preparation balanced.',
    conflictWarnings: parsed.conflictWarnings || [],
    prerequisiteAdjustments: parsed.prerequisiteAdjustments || [],
    affectedOriginalSessionIds: params.missedSessionIds,
    proposedSessions: (parsed.proposedSessions || []).map((s, idx) => ({
      ...s,
      id: s.id || `rescue-ses-${Date.now()}-${idx}`,
      date: s.date || params.weekDates[s.day] || new Date().toISOString().slice(0, 10),
      aiGenerated: true,
    })),
  };
}

function loadDocumentContentBlocks(
  docs: Array<AcademicDocument & { storedFilename: string }>
): Array<
  | { type: 'document'; mime_type: string; data: string }
  | { type: 'image'; mime_type: string; data: string }
  | { type: 'text'; text: string }
> {
  const blocks: Array<
    | { type: 'document'; mime_type: string; data: string }
    | { type: 'image'; mime_type: string; data: string }
    | { type: 'text'; text: string }
  > = [];

  for (const doc of docs) {
    const filePath = resolveSafeUploadPath(doc.storedFilename);
    if (!fs.existsSync(filePath)) continue;

    if (doc.mimeType === 'application/pdf') {
      const buf = fs.readFileSync(filePath);
      blocks.push({
        type: 'text',
        text: `[SOURCE FILE START: "${doc.title}" (filename: ${doc.originalFilename}, subject: ${doc.subjectName}, unit: ${doc.unitName})]`,
      });
      blocks.push({
        type: 'document',
        mime_type: 'application/pdf',
        data: buf.toString('base64'),
      });
    } else if (doc.mimeType.startsWith('image/')) {
      const buf = fs.readFileSync(filePath);
      blocks.push({
        type: 'text',
        text: `[SOURCE IMAGE START: "${doc.title}" (filename: ${doc.originalFilename}, subject: ${doc.subjectName}, unit: ${doc.unitName})]`,
      });
      blocks.push({
        type: 'image',
        mime_type: doc.mimeType,
        data: buf.toString('base64'),
      });
    } else if (doc.extractedText) {
      blocks.push({
        type: 'text',
        text: `[SOURCE TEXT FILE: "${doc.title}" (filename: ${doc.originalFilename}, subject: ${doc.subjectName}, unit: ${doc.unitName})]\n${doc.extractedText.slice(0, 30000)}\n[SOURCE FILE END]`,
      });
    } else {
      const textContent = fs.readFileSync(filePath, 'utf8');
      blocks.push({
        type: 'text',
        text: `[SOURCE TEXT FILE: "${doc.title}" (filename: ${doc.originalFilename})]\n${textContent.slice(0, 30000)}\n[SOURCE FILE END]`,
      });
    }
  }
  return blocks;
}

export async function runAiLearningAssistant(params: {
  question: string;
  subjectName: string;
  discipline: string;
  unitName: string;
  topicName: string;
  mode: 'Beginner' | 'Exam' | 'Deep Learning';
  action: 'explain' | 'notes' | 'practice' | 'flashcards' | 'quiz';
  history: Array<{ role: 'user' | 'assistant'; text: string }>;
  attachedDocs: Array<AcademicDocument & { storedFilename: string }>;
}) {
  const ai = getAiClient();
  const docBlocks = loadDocumentContentBlocks(params.attachedDocs);

  const modeRules =
    params.mode === 'Beginner'
      ? 'Use simple, clear English with everyday analogies and approachable examples.'
      : params.mode === 'Exam'
        ? 'Format as structured university examination answers with clear headings, numbered key points, definitions, and ASCII/text diagrams where helpful. Never promise that a question will appear on an exam.'
        : 'Provide rigorous deep-learning coverage with underlying mechanisms, edge cases, formal reasoning, and real-world applications.';

  const disciplineRules =
    params.discipline === 'Programming'
      ? 'Include clean, runnable code examples and a practical coding exercise.'
      : params.discipline === 'Mathematics'
        ? 'Show clear step-by-step derivations and calculations.'
        : params.discipline === 'Science'
          ? 'Include experimental context, structured text diagrams, and practical examples.'
          : 'Provide structured revision notes and active-recall questions.';

  const actionInstruction =
    params.action === 'notes'
      ? 'Generate concise, well-organized study notes.'
      : params.action === 'practice'
        ? 'Generate 5 progressive practice questions with brief solution hints.'
        : params.action === 'flashcards'
          ? 'Generate 6 study flashcards formatted clearly as Q / A pairs.'
          : params.action === 'quiz'
            ? 'Generate a 5-question multiple-choice self-test with answers and brief explanations at the end.'
            : 'Answer the student question thoroughly.';

  const historyText = params.history
    .slice(-6)
    .map((m) => `${m.role === 'user' ? 'Student' : 'Tutor'}: ${m.text}`)
    .join('\n\n');

  const inputBlocks = [
    ...docBlocks,
    {
      type: 'text' as const,
      text: [
        `Subject: ${params.subjectName} (${params.discipline})`,
        `Unit: ${params.unitName}`,
        `Topic: ${params.topicName}`,
        `Explanation Mode: ${params.mode}`,
        `Requested Output: ${actionInstruction}`,
        historyText ? `Recent Conversation:\n${historyText}` : '',
        `Student Request: ${params.question}`,
      ]
        .filter(Boolean)
        .join('\n\n'),
    },
  ];

  const interaction = await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    input: inputBlocks,
    system_instruction: [
      'You are the Semester Sprint AI Learning Assistant.',
      modeRules,
      disciplineRules,
      'IMPORTANT SOURCE TRANSPARENCY: Clearly separate any facts quoted/referenced from the student\'s uploaded documents under a section titled "From Your Uploaded Materials" (citing exact filenames) vs. general explanations under "AI Academic Explanation". If no uploaded documents are attached or they do not cover the question, state that clearly.',
    ].join('\n'),
    store: false,
  });

  return {
    answer: interaction.output_text || 'No response generated.',
    usedDocuments: params.attachedDocs.map((d) => d.originalFilename),
  };
}

export async function askMyNotesWithAi(params: {
  question: string;
  docs: Array<AcademicDocument & { storedFilename: string }>;
}) {
  const ai = getAiClient();
  if (params.docs.length === 0) {
    throw new Error('Select at least one document from My Library first.');
  }

  const docBlocks = loadDocumentContentBlocks(params.docs);
  docBlocks.push({
    type: 'text',
    text: `Question based strictly on the selected uploaded files above:\n${params.question}`,
  });

  const interaction = await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    input: docBlocks,
    system_instruction: [
      'You are the Ask My Notes research assistant.',
      'STRICT GROUNDING RULES:',
      '1. Answer ONLY using the content inside the selected uploaded files provided above.',
      '2. Cite exact source filenames and page numbers (or sections) when available.',
      '3. If the selected files do not contain enough information to answer the question, explicitly state: "The selected documents do not contain information to answer this question." Set groundedInFiles to false.',
      '4. Never fabricate filenames, page numbers, quotes, or exam guarantees.',
    ].join('\n'),
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          answer: { type: 'string' },
          groundedInFiles: { type: 'boolean' },
          citations: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                filename: { type: 'string' },
                pageOrSection: { type: 'string' },
                excerpt: { type: 'string' },
              },
              required: ['filename', 'pageOrSection', 'excerpt'],
            },
          },
        },
        required: ['answer', 'groundedInFiles', 'citations'],
      },
    },
  });

  return JSON.parse(interaction.output_text?.trim() || '{}') as {
    answer: string;
    groundedInFiles: boolean;
    citations: Array<{ filename: string; pageOrSection: string; excerpt: string }>;
  };
}

export async function analyzePyqPapersWithAi(params: {
  docs: Array<AcademicDocument & { storedFilename: string }>;
}) {
  const ai = getAiClient();
  if (params.docs.length === 0) {
    throw new Error('Select at least one Previous-Year Question paper to analyze.');
  }

  const docBlocks = loadDocumentContentBlocks(params.docs);
  docBlocks.push({
    type: 'text',
    text: `Analyze these ${params.docs.length} uploaded question paper(s). Extract each question, identify its subject/unit/topic, marks if listed, and compute the exact observed frequency of repeated or closely similar questions across ONLY these ${params.docs.length} uploaded documents.`,
  });

  const interaction = await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    input: docBlocks,
    system_instruction: [
      'You are an academic Previous-Year Question (PYQ) analyzer.',
      'CRITICAL RULES:',
      '1. Extract only questions actually present in the uploaded documents.',
      '2. Count observed frequency strictly across the uploaded papers provided (never invent frequencies or extrapolate).',
      '3. Never claim or promise that any question will appear in an upcoming examination.',
    ].join('\n'),
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          papersAnalyzed: { type: 'integer' },
          extractedQuestions: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                questionText: { type: 'string' },
                unitName: { type: 'string' },
                topicName: { type: 'string' },
                marks: { type: 'string' },
                frequencyObserved: { type: 'integer' },
                appearsInFilenames: { type: 'array', items: { type: 'string' } },
              },
              required: ['questionText', 'unitName', 'topicName', 'frequencyObserved', 'appearsInFilenames'],
            },
          },
        },
        required: ['papersAnalyzed', 'extractedQuestions'],
      },
    },
  });

  return JSON.parse(interaction.output_text?.trim() || '{"papersAnalyzed":0,"extractedQuestions":[]}') as {
    papersAnalyzed: number;
    extractedQuestions: Array<{
      questionText: string;
      unitName: string;
      topicName: string;
      marks?: string;
      frequencyObserved: number;
      appearsInFilenames: string[];
    }>;
  };
}
