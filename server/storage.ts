import fs from 'node:fs';
import path from 'node:path';
import type {
  AcademicDocument,
  DayOfWeek,
  ExamItem,
  ExtractedPyqItem,
  LibraryFolder,
  StudentProfile,
  StudySession,
  SubjectItem,
  TimetableSlot,
  WorkspaceState,
} from '../src/types/academic';
import { buildSamplePdfBuffer } from './pdfSample';

export const IS_VERCEL = Boolean(process.env.VERCEL || process.env.VERCEL_ENV);

const REDIS_URL = (
  process.env.UPSTASH_REDIS_REST_URL ||
  process.env.KV_REST_API_URL ||
  ''
).replace(/\/+$/, '');
const REDIS_TOKEN =
  process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || '';

export const HAS_REMOTE_PERSISTENCE = Boolean(REDIS_URL && REDIS_TOKEN);

const REDIS_WORKSPACE_KEY = 'semester-sprint:workspace:v1';
const REDIS_FILE_KEY_PREFIX = 'semester-sprint:file:';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const DB_FILE = path.resolve(DATA_DIR, 'semester-sprint-db.json');

export interface StoredDocumentRecord extends AcademicDocument {
  storedFilename: string;
}

export interface InternalDatabase {
  profile: StudentProfile;
  subjects: SubjectItem[];
  timetable: TimetableSlot[];
  exams: ExamItem[];
  sessions: StudySession[];
  documents: StoredDocumentRecord[];
  extractedQuestions: ExtractedPyqItem[];
  folders: LibraryFolder[];
}

// Ephemeral in-memory fallback strictly when running on Vercel without Redis/KV env vars configured.
// Avoids crashing on Vercel's read-only filesystem (/var/task).
let memoryDb: InternalDatabase | null = null;
const memoryFiles = new Map<string, Buffer>();

// ---------- Upstash Redis / Vercel KV REST helpers ----------

async function redisCommand<T = unknown>(command: Array<string>): Promise<T> {
  const res = await fetch(REDIS_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${REDIS_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(command),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Remote storage request failed (${res.status}): ${text.slice(0, 200)}`);
  }
  const json = (await res.json()) as { result?: T; error?: string };
  if (json.error) {
    throw new Error(`Remote storage error: ${json.error}`);
  }
  return json.result as T;
}

// ---------- Local disk helpers (non-Vercel only) ----------

function ensureLocalDirectories() {
  if (IS_VERCEL) return;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

export function sanitizeStoredFilename(storedFilename: string): string {
  const safeBase = path.basename(storedFilename).replace(/[^a-zA-Z0-9._-]/g, '_');
  if (!safeBase || safeBase === '.' || safeBase === '..') {
    throw new Error('Invalid file name');
  }
  return safeBase;
}

export function resolveSafeUploadPath(storedFilename: string): string {
  const safeBase = sanitizeStoredFilename(storedFilename);
  const resolved = path.resolve(UPLOADS_DIR, safeBase);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
    throw new Error('Invalid file path');
  }
  return resolved;
}

// ---------- Sample Demo Data (built purely in memory, zero disk requirement) ----------

function getSampleSeedContent() {
  const javaPdfName = 'sample_java_inheritance_unit2.pdf';
  const javaPdfBuffer = buildSamplePdfBuffer([
    {
      title: 'CS301: Object-Oriented Java — Unit 2: Inheritance & Class Hierarchies',
      lines: [
        '1. Concept of Inheritance',
        'Inheritance allows a subclass (child) to acquire fields and methods of a superclass (parent)',
        'using the extends keyword. It promotes code reuse and establishes an IS-A relationship.',
        '',
        '2. Types of Inheritance in Java',
        '- Single Inheritance: Class B extends Class A.',
        '- Multilevel Inheritance: Class C extends B, and B extends A.',
        '- Hierarchical Inheritance: Multiple subclasses inherit from one superclass.',
        'Note: Java does not support multiple inheritance with classes to avoid the Diamond Problem;',
        'instead, Java uses interfaces (implements) for multiple type inheritance.',
        '',
        '3. The super Keyword & Constructor Chaining',
        'super() invokes the immediate parent class constructor and must be the first statement.',
        'super.methodName() accesses an overridden method or hidden field from the parent class.',
      ],
    },
    {
      title: 'Unit 2 (Continued) — Method Overriding & Dynamic Polymorphism',
      lines: [
        '4. Method Overriding Rules',
        '- Same method name, parameter list, and compatible return type (covariant return allowed).',
        '- Access modifier cannot be more restrictive than the superclass method.',
        '- private, static, and final methods cannot be overridden (static methods are hidden).',
        '',
        '5. Runtime Polymorphism (Dynamic Method Dispatch)',
        'When a superclass reference holds a subclass object (Parent p = new Child();), the JVM',
        'determines which overridden method to invoke at runtime based on the actual object type.',
        '',
        '6. Common Exam Pitfall',
        'Variable binding is resolved at compile time (reference type), whereas overridden instance',
        'method invocation is resolved at runtime (object type).',
      ],
    },
  ]);

  const dbmsNotesName = 'sample_dbms_normalization_notes.txt';
  const dbmsNotesText = [
    'DBMS Unit 3: Normalization & Functional Dependencies (Sample Personal Notes)',
    'Page 1 — Functional Dependency & Closure',
    'A functional dependency X -> Y holds if whenever two tuples agree on X, they must agree on Y.',
    'Attribute Closure (X+): Set of all attributes functionally determined by X using Armstrong axioms.',
    '',
    'Page 2 — Normal Forms Summary',
    '1NF: Atomic attribute values, no repeating groups.',
    '2NF: In 1NF and no partial dependency (non-prime attribute dependent on proper subset of candidate key).',
    '3NF: In 2NF and no transitive dependency (for every X -> A, either X is a superkey or A is prime).',
    'BCNF (Boyce-Codd Normal Form): For every non-trivial dependency X -> A, X must be a superkey.',
    'Note: Every relation in BCNF is in 3NF, but not every 3NF relation is in BCNF.',
    'Lossless-Join Decomposition: R1 intersect R2 -> R1 or R1 intersect R2 -> R2 must hold.',
  ].join('\n');

  const pyq2024Name = 'sample_dbms_midsem_2024.txt';
  const pyq2024Text = [
    'MID-SEMESTER EXAMINATION 2024 — DATABASE MANAGEMENT SYSTEMS (CS304)',
    'Q1 (5 Marks) [Unit 1]: Compare Three-Schema Architecture with physical and logical data independence.',
    'Q2 (10 Marks) [Unit 3]: Define BCNF. Explain why BCNF is stricter than 3NF with a suitable example.',
    'Q3 (10 Marks) [Unit 3]: Given R(A,B,C,D,E) and F = {A->BC, CD->E, B->D, E->A}, find all candidate keys.',
    'Q4 (5 Marks) [Unit 2]: Write SQL queries using GROUP BY, HAVING, and correlated subqueries.',
  ].join('\n');

  const pyq2025Name = 'sample_dbms_midsem_2025.txt';
  const pyq2025Text = [
    'MID-SEMESTER EXAMINATION 2025 — DATABASE MANAGEMENT SYSTEMS (CS304)',
    'Q1 (10 Marks) [Unit 3]: Explain BCNF and contrast it with 3NF using an example relation that is in 3NF but not BCNF.',
    'Q2 (5 Marks) [Unit 1]: Distinguish between logical data independence and physical data independence.',
    'Q3 (10 Marks) [Unit 3]: Prove whether decomposition of R(A,B,C,D) into R1(A,B,C) and R2(C,D) is lossless.',
    'Q4 (5 Marks) [Unit 4]: Explain ACID properties of database transactions.',
  ].join('\n');

  return {
    javaPdfName,
    javaPdfBuffer,
    dbmsNotesName,
    dbmsNotesText,
    pyq2024Name,
    pyq2024Text,
    pyq2025Name,
    pyq2025Text,
    buffersByName: new Map<string, Buffer>([
      [javaPdfName, javaPdfBuffer],
      [dbmsNotesName, Buffer.from(dbmsNotesText, 'utf8')],
      [pyq2024Name, Buffer.from(pyq2024Text, 'utf8')],
      [pyq2025Name, Buffer.from(pyq2025Text, 'utf8')],
    ]),
  };
}

let cachedSampleBuffers: Map<string, Buffer> | null = null;
function getSampleBuffer(storedFilename: string): Buffer | null {
  if (!cachedSampleBuffers) {
    cachedSampleBuffers = getSampleSeedContent().buffersByName;
  }
  return cachedSampleBuffers.get(storedFilename) ?? null;
}

function getRelativeDateString(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

function getWeekDayDates(): Record<DayOfWeek, string> {
  const now = new Date();
  const dayIndex = now.getDay(); // 0=Sun, 1=Mon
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
  const map = {} as Record<DayOfWeek, string>;
  days.forEach((day, idx) => {
    const dt = new Date(monday);
    dt.setDate(monday.getDate() + idx);
    map[day] = dt.toISOString().slice(0, 10);
  });
  return map;
}

function getTodayDayName(): DayOfWeek {
  const names: DayOfWeek[] = [
    'Sunday',
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
  ];
  return names[new Date().getDay()];
}

export async function createDemoDatabase(): Promise<InternalDatabase> {
  const weekDates = getWeekDayDates();
  const todayDay = getTodayDayName();
  const seed = getSampleSeedContent();

  // Save sample files to the configured storage backend (never to read-only Vercel cwd)
  for (const [filename, buffer] of seed.buffersByName.entries()) {
    await saveDocumentBuffer(filename, buffer);
  }

  const subjects: SubjectItem[] = [
    {
      id: 'sub-java',
      name: 'Object-Oriented Programming (Java)',
      code: 'CS301',
      discipline: 'Programming',
      isWeak: true,
      color: '#3157B7',
      units: [
        {
          id: 'u-java-1',
          name: 'Unit 1: Classes, Objects & Encapsulation',
          topics: [
            { id: 't-j-1', name: 'JVM Architecture & Bytecode', difficulty: 'Easy', completed: true, estimatedMinutes: 25 },
            { id: 't-j-2', name: 'Constructors & Access Modifiers', difficulty: 'Easy', completed: true, estimatedMinutes: 25 },
            { id: 't-j-3', name: 'Static Members & Encapsulation', difficulty: 'Medium', completed: true, estimatedMinutes: 25 },
          ],
        },
        {
          id: 'u-java-2',
          name: 'Unit 2: Inheritance & Polymorphism',
          topics: [
            { id: 't-j-4', name: 'Java Inheritance & super Keyword', difficulty: 'Medium', completed: false, estimatedMinutes: 25 },
            {
              id: 't-j-5',
              name: 'Polymorphism & Dynamic Method Dispatch',
              difficulty: 'Hard',
              completed: false,
              prerequisiteTopicNames: ['Java Inheritance & super Keyword'],
              estimatedMinutes: 30,
            },
            {
              id: 't-j-6',
              name: 'Abstract Classes & Interfaces',
              difficulty: 'Medium',
              completed: false,
              prerequisiteTopicNames: ['Polymorphism & Dynamic Method Dispatch'],
              estimatedMinutes: 25,
            },
          ],
        },
      ],
    },
    {
      id: 'sub-dbms',
      name: 'Database Management Systems',
      code: 'CS304',
      discipline: 'Theory',
      isWeak: false,
      color: '#5546B8',
      units: [
        {
          id: 'u-db-1',
          name: 'Unit 1: ER Modeling & Relational Algebra',
          topics: [
            { id: 't-d-1', name: 'Three-Schema Architecture & Data Independence', difficulty: 'Easy', completed: true, estimatedMinutes: 25 },
            { id: 't-d-2', name: 'ER Diagrams to Relational Tables', difficulty: 'Medium', completed: true, estimatedMinutes: 25 },
          ],
        },
        {
          id: 'u-db-3',
          name: 'Unit 3: Normalization & Functional Dependencies',
          topics: [
            { id: 't-d-3', name: 'Functional Dependencies & Candidate Keys', difficulty: 'Hard', completed: false, estimatedMinutes: 30 },
            {
              id: 't-d-4',
              name: '3NF vs BCNF Decomposition',
              difficulty: 'Hard',
              completed: false,
              prerequisiteTopicNames: ['Functional Dependencies & Candidate Keys'],
              estimatedMinutes: 30,
            },
          ],
        },
      ],
    },
    {
      id: 'sub-dsa',
      name: 'Data Structures & Algorithms',
      code: 'CS302',
      discipline: 'Programming',
      isWeak: false,
      color: '#0F766E',
      units: [
        {
          id: 'u-dsa-1',
          name: 'Unit 2: Trees & Balanced Search',
          topics: [
            { id: 't-a-1', name: 'Binary Search Tree Traversals', difficulty: 'Medium', completed: true, estimatedMinutes: 25 },
            { id: 't-a-2', name: 'AVL Tree Rotations', difficulty: 'Hard', completed: false, estimatedMinutes: 30 },
          ],
        },
      ],
    },
    {
      id: 'sub-math',
      name: 'Discrete Mathematics',
      code: 'MA301',
      discipline: 'Mathematics',
      isWeak: true,
      color: '#B45309',
      units: [
        {
          id: 'u-m-1',
          name: 'Unit 1: Logic, Graphs & Recurrence',
          topics: [
            { id: 't-m-1', name: 'Predicate Logic & Quantifiers', difficulty: 'Medium', completed: true, estimatedMinutes: 25 },
            { id: 't-m-2', name: 'Recurrence Relations & Master Theorem', difficulty: 'Hard', completed: false, estimatedMinutes: 30 },
          ],
        },
      ],
    },
  ];

  const timetable: TimetableSlot[] = [
    { id: 'tt-1', day: 'Monday', startTime: '09:00', endTime: '11:00', label: 'CS301 Java Lecture + Lab', subjectCode: 'CS301' },
    { id: 'tt-2', day: 'Monday', startTime: '14:00', endTime: '15:30', label: 'CS304 DBMS Lecture', subjectCode: 'CS304' },
    { id: 'tt-3', day: 'Tuesday', startTime: '10:00', endTime: '12:00', label: 'CS302 DSA Studio', subjectCode: 'CS302' },
    { id: 'tt-4', day: 'Wednesday', startTime: '09:00', endTime: '11:00', label: 'MA301 Discrete Math', subjectCode: 'MA301' },
    { id: 'tt-5', day: 'Thursday', startTime: '11:00', endTime: '13:00', label: 'CS304 DBMS Lab', subjectCode: 'CS304' },
    { id: 'tt-6', day: 'Friday', startTime: '09:30', endTime: '11:30', label: 'CS301 & CS302 Seminar', subjectCode: 'CS301' },
  ];

  const exams: ExamItem[] = [
    {
      id: 'ex-1',
      subjectId: 'sub-java',
      subjectName: 'Object-Oriented Programming (Java)',
      examType: 'Mid-Semester Exam',
      date: getRelativeDateString(9),
      syllabusScope: 'Units 1 & 2 (Classes, Inheritance, Polymorphism)',
    },
    {
      id: 'ex-2',
      subjectId: 'sub-dbms',
      subjectName: 'Database Management Systems',
      examType: 'Mid-Semester Exam',
      date: getRelativeDateString(14),
      syllabusScope: 'Units 1 to 3 (ER Modeling, SQL, Normalization)',
    },
    {
      id: 'ex-3',
      subjectId: 'sub-math',
      subjectName: 'Discrete Mathematics',
      examType: 'Quiz Assessment',
      date: getRelativeDateString(21),
      syllabusScope: 'Unit 1 (Predicate Logic & Recurrence)',
    },
  ];

  const sessions: StudySession[] = [
    {
      id: 'ses-1',
      day: 'Monday',
      date: weekDates.Monday,
      startTime: '17:00',
      durationMinutes: 25,
      subjectId: 'sub-java',
      subjectName: 'Object-Oriented Programming (Java)',
      unitName: 'Unit 1: Classes, Objects & Encapsulation',
      topicName: 'Static Members & Encapsulation',
      priority: 'Medium',
      status: 'completed',
      kind: 'study',
      aiGenerated: true,
    },
    {
      id: 'ses-2',
      day: 'Tuesday',
      date: weekDates.Tuesday,
      startTime: '18:00',
      durationMinutes: 25,
      subjectId: 'sub-java',
      subjectName: 'Object-Oriented Programming (Java)',
      unitName: 'Unit 2: Inheritance & Polymorphism',
      topicName: 'Java Inheritance & super Keyword',
      priority: 'High',
      status: 'missed',
      kind: 'study',
      aiGenerated: true,
      notes: 'Prerequisite before Polymorphism & Dynamic Method Dispatch',
    },
    {
      id: 'ses-3',
      day: todayDay,
      date: weekDates[todayDay],
      startTime: '16:30',
      durationMinutes: 25,
      subjectId: 'sub-java',
      subjectName: 'Object-Oriented Programming (Java)',
      unitName: 'Unit 2: Inheritance & Polymorphism',
      topicName: 'Polymorphism & Dynamic Method Dispatch',
      priority: 'High',
      status: 'pending',
      kind: 'study',
      aiGenerated: true,
      notes: 'Depends on Java Inheritance & super Keyword',
    },
    {
      id: 'ses-4',
      day: todayDay,
      date: weekDates[todayDay],
      startTime: '17:15',
      durationMinutes: 25,
      subjectId: 'sub-dbms',
      subjectName: 'Database Management Systems',
      unitName: 'Unit 3: Normalization & Functional Dependencies',
      topicName: '3NF vs BCNF Decomposition',
      priority: 'High',
      status: 'pending',
      kind: 'study',
      aiGenerated: true,
    },
    {
      id: 'ses-5',
      day: todayDay,
      date: weekDates[todayDay],
      startTime: '19:30',
      durationMinutes: 20,
      subjectId: 'sub-dsa',
      subjectName: 'Data Structures & Algorithms',
      unitName: 'Unit 2: Trees & Balanced Search',
      topicName: 'Binary Search Tree Traversals',
      priority: 'Medium',
      status: 'completed',
      kind: 'revision',
      aiGenerated: true,
    },
    {
      id: 'ses-6',
      day: 'Friday',
      date: weekDates.Friday,
      startTime: '17:00',
      durationMinutes: 25,
      subjectId: 'sub-math',
      subjectName: 'Discrete Mathematics',
      unitName: 'Unit 1: Logic, Graphs & Recurrence',
      topicName: 'Recurrence Relations & Master Theorem',
      priority: 'High',
      status: 'pending',
      kind: 'practice',
      aiGenerated: true,
    },
    {
      id: 'ses-7',
      day: 'Saturday',
      date: weekDates.Saturday,
      startTime: '10:30',
      durationMinutes: 30,
      subjectId: 'sub-dbms',
      subjectName: 'Database Management Systems',
      unitName: 'Unit 3: Normalization & Functional Dependencies',
      topicName: 'PYQ Timed Practice & Buffer Review',
      priority: 'Medium',
      status: 'pending',
      kind: 'buffer',
      aiGenerated: true,
    },
  ];

  const documents: StoredDocumentRecord[] = [
    {
      id: 'doc-java-pdf',
      title: 'Java Inheritance & Polymorphism Reference Guide',
      originalFilename: 'Java_Inheritance_Unit2_Notes.pdf',
      storedFilename: seed.javaPdfName,
      mimeType: 'application/pdf',
      extension: 'pdf',
      sizeBytes: seed.javaPdfBuffer.byteLength,
      subjectId: 'sub-java',
      subjectName: 'Object-Oriented Programming (Java)',
      unitName: 'Unit 2: Inheritance & Polymorphism',
      topicName: 'Java Inheritance & super Keyword',
      academicYear: '2025-26',
      category: 'Class Notes',
      description: 'Sample demo PDF covering inheritance types, super keyword, method overriding, and dynamic dispatch.',
      favourite: true,
      uploadedAt: new Date(Date.now() - 86400000 * 3).toISOString(),
      extractedText: 'Page 1: Java Inheritance, extends keyword, Single/Multilevel/Hierarchical inheritance, super() constructor chaining. Page 2: Method overriding rules, Runtime Polymorphism, Dynamic Method Dispatch.',
      pageCountEstimate: 2,
      isSampleDemo: true,
    },
    {
      id: 'doc-dbms-notes',
      title: 'DBMS Normalization & BCNF Summary Notes',
      originalFilename: 'DBMS_Unit3_Normalization_Notes.txt',
      storedFilename: seed.dbmsNotesName,
      mimeType: 'text/plain',
      extension: 'txt',
      sizeBytes: Buffer.byteLength(seed.dbmsNotesText, 'utf8'),
      subjectId: 'sub-dbms',
      subjectName: 'Database Management Systems',
      unitName: 'Unit 3: Normalization & Functional Dependencies',
      topicName: '3NF vs BCNF Decomposition',
      academicYear: '2025-26',
      category: 'Personal Notes',
      description: 'Concise study notes on attribute closures, 1NF to BCNF definitions, and lossless-join decomposition.',
      favourite: true,
      uploadedAt: new Date(Date.now() - 86400000 * 2).toISOString(),
      extractedText: seed.dbmsNotesText,
      pageCountEstimate: 2,
      isSampleDemo: true,
    },
    {
      id: 'doc-dbms-pyq-2024',
      title: 'DBMS Mid-Semester Question Paper 2024',
      originalFilename: 'DBMS_MidSem_2024.txt',
      storedFilename: seed.pyq2024Name,
      mimeType: 'text/plain',
      extension: 'txt',
      sizeBytes: Buffer.byteLength(seed.pyq2024Text, 'utf8'),
      subjectId: 'sub-dbms',
      subjectName: 'Database Management Systems',
      unitName: 'Unit 3: Normalization & Functional Dependencies',
      topicName: '3NF vs BCNF Decomposition',
      academicYear: '2024',
      category: 'Previous-Year Questions',
      examType: 'Mid-Semester',
      description: 'Sample 2024 Mid-Semester exam paper for DBMS.',
      favourite: false,
      uploadedAt: new Date(Date.now() - 86400000 * 5).toISOString(),
      extractedText: seed.pyq2024Text,
      pageCountEstimate: 1,
      isSampleDemo: true,
    },
    {
      id: 'doc-dbms-pyq-2025',
      title: 'DBMS Mid-Semester Question Paper 2025',
      originalFilename: 'DBMS_MidSem_2025.txt',
      storedFilename: seed.pyq2025Name,
      mimeType: 'text/plain',
      extension: 'txt',
      sizeBytes: Buffer.byteLength(seed.pyq2025Text, 'utf8'),
      subjectId: 'sub-dbms',
      subjectName: 'Database Management Systems',
      unitName: 'Unit 3: Normalization & Functional Dependencies',
      topicName: '3NF vs BCNF Decomposition',
      academicYear: '2025',
      category: 'Previous-Year Questions',
      examType: 'Mid-Semester',
      description: 'Sample 2025 Mid-Semester exam paper for DBMS.',
      favourite: false,
      uploadedAt: new Date(Date.now() - 86400000 * 1).toISOString(),
      extractedText: seed.pyq2025Text,
      pageCountEstimate: 1,
      isSampleDemo: true,
    },
  ];

  const extractedQuestions: ExtractedPyqItem[] = [
    {
      id: 'pyq-1',
      documentId: 'doc-dbms-pyq-2024',
      documentTitle: 'DBMS Mid-Semester Question Paper 2024',
      subjectId: 'sub-dbms',
      subjectName: 'Database Management Systems',
      unitName: 'Unit 3: Normalization & Functional Dependencies',
      topicName: '3NF vs BCNF Decomposition',
      academicYear: '2024',
      examType: 'Mid-Semester',
      questionText: 'Define BCNF. Explain why BCNF is stricter than 3NF with a suitable example.',
      marks: '10 Marks',
      frequencyObserved: 2,
      appearsInDocuments: ['DBMS Mid-Semester Question Paper 2024', 'DBMS Mid-Semester Question Paper 2025'],
    },
    {
      id: 'pyq-2',
      documentId: 'doc-dbms-pyq-2024',
      documentTitle: 'DBMS Mid-Semester Question Paper 2024',
      subjectId: 'sub-dbms',
      subjectName: 'Database Management Systems',
      unitName: 'Unit 1: ER Modeling & Relational Algebra',
      topicName: 'Three-Schema Architecture & Data Independence',
      academicYear: '2024',
      examType: 'Mid-Semester',
      questionText: 'Compare Three-Schema Architecture with physical and logical data independence.',
      marks: '5 Marks',
      frequencyObserved: 2,
      appearsInDocuments: ['DBMS Mid-Semester Question Paper 2024', 'DBMS Mid-Semester Question Paper 2025'],
    },
    {
      id: 'pyq-3',
      documentId: 'doc-dbms-pyq-2024',
      documentTitle: 'DBMS Mid-Semester Question Paper 2024',
      subjectId: 'sub-dbms',
      subjectName: 'Database Management Systems',
      unitName: 'Unit 3: Normalization & Functional Dependencies',
      topicName: 'Functional Dependencies & Candidate Keys',
      academicYear: '2024',
      examType: 'Mid-Semester',
      questionText: 'Given R(A,B,C,D,E) and F = {A->BC, CD->E, B->D, E->A}, find all candidate keys.',
      marks: '10 Marks',
      frequencyObserved: 1,
      appearsInDocuments: ['DBMS Mid-Semester Question Paper 2024'],
    },
  ];

  const folders: LibraryFolder[] = [
    { id: 'fld-1', name: 'Java Unit 2 Core', subjectId: 'sub-java', unitName: 'Unit 2: Inheritance & Polymorphism' },
    { id: 'fld-2', name: 'DBMS Normalization & PYQs', subjectId: 'sub-dbms', unitName: 'Unit 3: Normalization & Functional Dependencies' },
  ];

  return {
    profile: {
      name: 'Aarav Sharma',
      college: 'National Institute of Engineering',
      course: 'B.Tech',
      branch: 'Computer Science & Engineering',
      semester: 'Semester 5',
      availableStudyHoursPerDay: 3.5,
      preferredStudyTiming: 'Evening',
      academicTarget: 'Balanced',
      onboardingCompleted: true,
      isDemoData: true,
      theme: 'light',
    },
    subjects,
    timetable,
    exams,
    sessions,
    documents,
    extractedQuestions,
    folders,
  };
}

export function createEmptyDatabase(): InternalDatabase {
  return {
    profile: {
      name: '',
      college: '',
      course: 'B.Tech',
      branch: '',
      semester: 'Semester 1',
      availableStudyHoursPerDay: 3,
      preferredStudyTiming: 'Evening',
      academicTarget: 'Balanced',
      onboardingCompleted: false,
      isDemoData: false,
      theme: 'light',
    },
    subjects: [],
    timetable: [],
    exams: [],
    sessions: [],
    documents: [],
    extractedQuestions: [],
    folders: [],
  };
}

// ---------- Document Buffer Persistence ----------

export async function saveDocumentBuffer(storedFilename: string, buffer: Buffer): Promise<void> {
  const safeBase = sanitizeStoredFilename(storedFilename);

  if (HAS_REMOTE_PERSISTENCE) {
    await redisCommand(['SET', `${REDIS_FILE_KEY_PREFIX}${safeBase}`, buffer.toString('base64')]);
    return;
  }

  if (IS_VERCEL) {
    memoryFiles.set(safeBase, buffer);
    return;
  }

  ensureLocalDirectories();
  fs.writeFileSync(resolveSafeUploadPath(safeBase), buffer);
}

export async function readDocumentBuffer(storedFilename: string): Promise<Buffer | null> {
  const safeBase = sanitizeStoredFilename(storedFilename);

  if (HAS_REMOTE_PERSISTENCE) {
    const b64 = await redisCommand<string | null>(['GET', `${REDIS_FILE_KEY_PREFIX}${safeBase}`]);
    if (typeof b64 === 'string' && b64.length > 0) {
      return Buffer.from(b64, 'base64');
    }
    // Regenerate seeded demo buffers cleanly if not present
    return getSampleBuffer(safeBase);
  }

  if (IS_VERCEL) {
    return memoryFiles.get(safeBase) ?? getSampleBuffer(safeBase);
  }

  const filePath = resolveSafeUploadPath(safeBase);
  if (fs.existsSync(filePath)) {
    return fs.readFileSync(filePath);
  }
  return getSampleBuffer(safeBase);
}

export async function deleteDocumentBuffer(storedFilename: string): Promise<void> {
  const safeBase = sanitizeStoredFilename(storedFilename);

  if (HAS_REMOTE_PERSISTENCE) {
    await redisCommand(['DEL', `${REDIS_FILE_KEY_PREFIX}${safeBase}`]).catch(() => undefined);
    return;
  }

  if (IS_VERCEL) {
    memoryFiles.delete(safeBase);
    return;
  }

  try {
    const filePath = resolveSafeUploadPath(safeBase);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  } catch {
    // ignore missing file
  }
}

export async function removeAllUploadedFiles(existingDb?: InternalDatabase): Promise<void> {
  if (HAS_REMOTE_PERSISTENCE) {
    if (existingDb) {
      for (const doc of existingDb.documents) {
        await deleteDocumentBuffer(doc.storedFilename);
      }
    }
    return;
  }

  if (IS_VERCEL) {
    memoryFiles.clear();
    return;
  }

  ensureLocalDirectories();
  for (const file of fs.readdirSync(UPLOADS_DIR)) {
    const full = path.resolve(UPLOADS_DIR, file);
    if (full.startsWith(UPLOADS_DIR + path.sep)) {
      fs.unlinkSync(full);
    }
  }
}

// ---------- Database State Persistence ----------

export async function loadDatabase(): Promise<InternalDatabase> {
  if (HAS_REMOTE_PERSISTENCE) {
    const raw = await redisCommand<string | null>(['GET', REDIS_WORKSPACE_KEY]);
    if (typeof raw === 'string' && raw.length > 0) {
      try {
        return JSON.parse(raw) as InternalDatabase;
      } catch {
        // Fall through to re-seed cleanly if JSON is corrupted
      }
    }
    const demo = await createDemoDatabase();
    await saveDatabase(demo);
    return demo;
  }

  if (IS_VERCEL) {
    if (!memoryDb) {
      memoryDb = await createDemoDatabase();
    }
    return memoryDb;
  }

  ensureLocalDirectories();
  if (!fs.existsSync(DB_FILE)) {
    const demo = await createDemoDatabase();
    await saveDatabase(demo);
    return demo;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    return JSON.parse(raw) as InternalDatabase;
  } catch {
    const demo = await createDemoDatabase();
    await saveDatabase(demo);
    return demo;
  }
}

export async function saveDatabase(db: InternalDatabase): Promise<void> {
  if (HAS_REMOTE_PERSISTENCE) {
    await redisCommand(['SET', REDIS_WORKSPACE_KEY, JSON.stringify(db)]);
    return;
  }

  if (IS_VERCEL) {
    memoryDb = db;
    return;
  }

  ensureLocalDirectories();
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf8');
}

export function getStorageModeDescription(): string {
  if (HAS_REMOTE_PERSISTENCE) {
    return 'Persistent Cloud Storage (Upstash Redis / Vercel KV — private files & synced state)';
  }
  if (IS_VERCEL) {
    return 'Temporary In-Memory Mode on Vercel (Connect Upstash Redis in Vercel Storage for persistent saving)';
  }
  return 'Local Server Storage (single-workspace disk storage)';
}

export function toPublicWorkspaceState(db: InternalDatabase): WorkspaceState {
  return {
    profile: db.profile,
    subjects: db.subjects,
    timetable: db.timetable,
    exams: db.exams,
    sessions: db.sessions,
    documents: db.documents.map(({ storedFilename: _omit, ...doc }) => doc),
    extractedQuestions: db.extractedQuestions,
    folders: db.folders,
    storageInfo: {
      mode: getStorageModeDescription(),
      privateFiles: true,
      aiConfigured: Boolean(
        process.env.GEMINI_API_KEY &&
          process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY' &&
          process.env.GEMINI_API_KEY.trim() !== ''
      ),
    },
  };
}

export async function getDocumentRecord(id: string): Promise<StoredDocumentRecord | undefined> {
  const db = await loadDatabase();
  return db.documents.find((d) => d.id === id);
}
