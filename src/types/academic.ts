export type AcademicTarget = 'Pass' | 'Balanced' | 'High Performance';

export type DayOfWeek =
  | 'Monday'
  | 'Tuesday'
  | 'Wednesday'
  | 'Thursday'
  | 'Friday'
  | 'Saturday'
  | 'Sunday';

export type SubjectDiscipline = 'Programming' | 'Mathematics' | 'Theory' | 'Science';

export interface TopicItem {
  id: string;
  name: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  completed: boolean;
  prerequisiteTopicNames?: string[];
  estimatedMinutes?: number;
}

export interface UnitItem {
  id: string;
  name: string;
  topics: TopicItem[];
}

export interface SubjectItem {
  id: string;
  name: string;
  code: string;
  discipline: SubjectDiscipline;
  isWeak: boolean;
  color: string;
  units: UnitItem[];
}

export interface TimetableSlot {
  id: string;
  day: DayOfWeek;
  startTime: string; // HH:mm
  endTime: string;   // HH:mm
  label: string;
  subjectCode?: string;
}

export interface ExamItem {
  id: string;
  subjectId: string;
  subjectName: string;
  examType: string;
  date: string; // YYYY-MM-DD
  syllabusScope: string;
}

export interface StudentProfile {
  name: string;
  college: string;
  course: string;
  branch: string;
  semester: string;
  availableStudyHoursPerDay: number;
  preferredStudyTiming: 'Early Morning' | 'Afternoon' | 'Evening' | 'Late Night';
  academicTarget: AcademicTarget;
  onboardingCompleted: boolean;
  isDemoData: boolean;
  theme: 'light' | 'dark';
}

export type SessionPriority = 'High' | 'Medium' | 'Low';
export type SessionStatus = 'pending' | 'completed' | 'missed';
export type SessionKind = 'study' | 'revision' | 'buffer' | 'practice';

export interface StudySession {
  id: string;
  day: DayOfWeek;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  durationMinutes: number;
  subjectId: string;
  subjectName: string;
  unitName: string;
  topicName: string;
  priority: SessionPriority;
  status: SessionStatus;
  kind: SessionKind;
  aiGenerated?: boolean;
  notes?: string;
}

export type DocumentCategory =
  | 'Personal Notes'
  | 'Previous-Year Questions'
  | 'Class Notes'
  | 'Reference Materials'
  | 'Other Documents';

export interface AcademicDocument {
  id: string;
  title: string;
  originalFilename: string;
  mimeType: string;
  extension: string;
  sizeBytes: number;
  subjectId: string;
  subjectName: string;
  unitName: string;
  topicName: string;
  academicYear: string;
  category: DocumentCategory;
  examType?: string;
  description: string;
  favourite: boolean;
  uploadedAt: string;
  extractedText?: string;
  pageCountEstimate?: number;
  isSampleDemo?: boolean;
}

export interface ExtractedPyqItem {
  id: string;
  documentId: string;
  documentTitle: string;
  subjectId: string;
  subjectName: string;
  unitName: string;
  topicName: string;
  academicYear: string;
  examType: string;
  questionText: string;
  marks?: string;
  frequencyObserved: number;
  appearsInDocuments: string[];
}

export interface LibraryFolder {
  id: string;
  name: string;
  subjectId: string;
  unitName?: string;
}

export interface WorkspaceState {
  profile: StudentProfile;
  subjects: SubjectItem[];
  timetable: TimetableSlot[];
  exams: ExamItem[];
  sessions: StudySession[];
  documents: AcademicDocument[];
  extractedQuestions: ExtractedPyqItem[];
  folders: LibraryFolder[];
  storageInfo: {
    mode: string;
    privateFiles: boolean;
    aiConfigured: boolean;
  };
}

export interface RescueProposal {
  explanation: string;
  conflictWarnings: string[];
  prerequisiteAdjustments: string[];
  affectedOriginalSessionIds: string[];
  proposedSessions: StudySession[];
}
