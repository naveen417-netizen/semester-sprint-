import { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  FileText,
  FolderPlus,
  Loader2,
  Printer,
  RefreshCw,
  Search,
  Sparkles,
  Star,
  Trash2,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  AcademicDocument,
  DocumentCategory,
  LibraryFolder,
  WorkspaceState,
} from '../types/academic';
import {
  analyzePyqPapers,
  askMyNotes,
  deleteDocumentById,
  replaceDocumentFile,
  updateDocumentMeta,
  uploadDocuments,
} from '../lib/api';
import { formatBytes } from '../lib/exports';

interface MyLibraryViewProps {
  workspace: WorkspaceState;
  onWorkspaceUpdate: (next: WorkspaceState) => void;
  onSaveFolders: (folders: LibraryFolder[]) => Promise<void>;
  onAskAiFromDoc: (doc: AcademicDocument) => void;
}

const CATEGORIES: DocumentCategory[] = [
  'Personal Notes',
  'Previous-Year Questions',
  'Class Notes',
  'Reference Materials',
  'Other Documents',
];

export function MyLibraryView({
  workspace,
  onWorkspaceUpdate,
  onSaveFolders,
  onAskAiFromDoc,
}: MyLibraryViewProps) {
  const [activeTab, setActiveTab] = useState<'files' | 'pyq' | 'ask-notes'>('files');
  const [searchQuery, setSearchQuery] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'recent' | 'title' | 'favourite'>('recent');

  // Upload Drawer / Modal
  const [showUpload, setShowUpload] = useState(false);
  const [uploadFilesList, setUploadFilesList] = useState<File[]>([]);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadSubjectId, setUploadSubjectId] = useState(workspace.subjects[0]?.id || 'general');
  const [uploadUnit, setUploadUnit] = useState('Unit 1');
  const [uploadTopic, setUploadTopic] = useState('General');
  const [uploadYear, setUploadYear] = useState('2025-26');
  const [uploadCategory, setUploadCategory] = useState<DocumentCategory>('Personal Notes');
  const [uploadExamType, setUploadExamType] = useState('Mid-Semester');
  const [uploadDesc, setUploadDesc] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Document Viewer State
  const [viewingDoc, setViewingDoc] = useState<AcademicDocument | null>(
    workspace.documents[0] || null
  );
  const [pdfPage, setPdfPage] = useState(1);
  const [zoomPercent, setZoomPercent] = useState(100);
  const [docSearchTerm, setDocSearchTerm] = useState('');

  // Folder management
  const [newFolderName, setNewFolderName] = useState('');
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [editingFolderName, setEditingFolderName] = useState('');

  // Ask My Notes State
  const [selectedNoteIds, setSelectedNoteIds] = useState<string[]>(
    workspace.documents.slice(0, 2).map((d) => d.id)
  );
  const [notesQuestion, setNotesQuestion] = useState('');
  const [notesAnswer, setNotesAnswer] = useState<{
    answer: string;
    groundedInFiles: boolean;
    citations: Array<{ filename: string; pageOrSection: string; excerpt: string }>;
  } | null>(null);
  const [askingNotes, setAskingNotes] = useState(false);
  const [notesError, setNotesError] = useState<string | null>(null);

  // PYQ Analysis State
  const [selectedPyqDocIds, setSelectedPyqDocIds] = useState<string[]>(
    workspace.documents
      .filter((d) => d.category === 'Previous-Year Questions')
      .map((d) => d.id)
  );
  const [analyzingPyq, setAnalyzingPyq] = useState(false);
  const [pyqError, setPyqError] = useState<string | null>(null);
  const [pyqFilterSubject, setPyqFilterSubject] = useState('all');

  const pyqCount = workspace.documents.filter(
    (d) => d.category === 'Previous-Year Questions'
  ).length;
  const notesCount = workspace.documents.filter((d) => d.category === 'Personal Notes').length;
  const favCount = workspace.documents.filter((d) => d.favourite).length;

  const filteredDocs = workspace.documents
    .filter((d) => {
      if (subjectFilter !== 'all' && d.subjectId !== subjectFilter) return false;
      if (categoryFilter !== 'all' && d.category !== categoryFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          d.title.toLowerCase().includes(q) ||
          d.originalFilename.toLowerCase().includes(q) ||
          d.subjectName.toLowerCase().includes(q) ||
          d.unitName.toLowerCase().includes(q) ||
          d.topicName.toLowerCase().includes(q)
        );
      }
      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'title') return a.title.localeCompare(b.title);
      if (sortBy === 'favourite') return Number(b.favourite) - Number(a.favourite);
      return b.uploadedAt.localeCompare(a.uploadedAt);
    });

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (uploadFilesList.length === 0) {
      setUploadError('Select at least one file to upload.');
      return;
    }
    setUploading(true);
    setUploadProgress(35);
    setUploadError(null);
    try {
      const fd = new FormData();
      uploadFilesList.forEach((f) => fd.append('files', f));
      fd.append('title', uploadTitle);
      fd.append('subjectId', uploadSubjectId);
      fd.append('unitName', uploadUnit);
      fd.append('topicName', uploadTopic);
      fd.append('academicYear', uploadYear);
      fd.append('category', uploadCategory);
      if (uploadCategory === 'Previous-Year Questions') {
        fd.append('examType', uploadExamType);
      }
      fd.append('description', uploadDesc);

      setUploadProgress(75);
      const res = await uploadDocuments(fd);
      setUploadProgress(100);
      onWorkspaceUpdate(res.state);
      if (res.documents[0]) {
        setViewingDoc(res.documents[0]);
      }
      setShowUpload(false);
      setUploadFilesList([]);
      setUploadTitle('');
      setUploadDesc('');
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  };

  const handleToggleFav = async (doc: AcademicDocument) => {
    const updated = await updateDocumentMeta(doc.id, { favourite: !doc.favourite });
    onWorkspaceUpdate(updated);
    if (viewingDoc?.id === doc.id) {
      setViewingDoc({ ...doc, favourite: !doc.favourite });
    }
  };

  const handleDeleteDoc = async (id: string) => {
    const updated = await deleteDocumentById(id);
    onWorkspaceUpdate(updated);
    if (viewingDoc?.id === id) {
      setViewingDoc(updated.documents[0] || null);
    }
  };

  const handleReplaceDoc = async (id: string, file: File | undefined) => {
    if (!file) return;
    const updated = await replaceDocumentFile(id, file);
    onWorkspaceUpdate(updated);
    const refreshed = updated.documents.find((d) => d.id === id) || null;
    setViewingDoc(refreshed);
  };

  const handleAskNotes = async (promptOverride?: string) => {
    const q = (promptOverride ?? notesQuestion).trim();
    if (!q) return;
    setNotesQuestion(q);
    setAskingNotes(true);
    setNotesError(null);
    try {
      const res = await askMyNotes({
        question: q,
        documentIds: selectedNoteIds,
      });
      setNotesAnswer(res);
    } catch (err) {
      setNotesError(err instanceof Error ? err.message : 'Failed to query selected notes.');
    } finally {
      setAskingNotes(false);
    }
  };

  const handleRunPyqAnalysis = async () => {
    setAnalyzingPyq(true);
    setPyqError(null);
    try {
      const res = await analyzePyqPapers({
        documentIds: selectedPyqDocIds,
      });
      onWorkspaceUpdate(res.state);
    } catch (err) {
      setPyqError(err instanceof Error ? err.message : 'Unable to analyze PYQ papers.');
    } finally {
      setAnalyzingPyq(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Library Dashboard Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 no-print">
        <div className="bg-white dark:bg-slate-900 border border-[#172554]/10 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-[#172554]/60 dark:text-slate-400">Total Files</div>
          <div className="text-2xl font-bold font-mono-tabular mt-1">
            {workspace.documents.length}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-[#172554]/10 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-[#172554]/60 dark:text-slate-400">Subjects</div>
          <div className="text-2xl font-bold font-mono-tabular mt-1">
            {workspace.subjects.length}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-[#172554]/10 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-[#172554]/60 dark:text-slate-400">Favourites</div>
          <div className="text-2xl font-bold font-mono-tabular mt-1">{favCount}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-[#172554]/10 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-[#172554]/60 dark:text-slate-400">PYQ Papers</div>
          <div className="text-2xl font-bold font-mono-tabular mt-1">{pyqCount}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-[#172554]/10 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-[#172554]/60 dark:text-slate-400">My Notes</div>
          <div className="text-2xl font-bold font-mono-tabular mt-1">{notesCount}</div>
        </div>
      </div>

      {/* Mode Switcher & Upload Action */}
      <div className="bg-white dark:bg-slate-900 border border-[#172554]/10 dark:border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-lg bg-[#FAF9F6] dark:bg-slate-800 border border-[#172554]/10 dark:border-slate-700">
          <button
            type="button"
            onClick={() => setActiveTab('files')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors ${
              activeTab === 'files'
                ? 'bg-white dark:bg-slate-900 text-[#172554] dark:text-white shadow-xs'
                : 'text-[#172554]/70 dark:text-slate-300'
            }`}
          >
            Files & Document Viewer
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('ask-notes')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors ${
              activeTab === 'ask-notes'
                ? 'bg-white dark:bg-slate-900 text-[#172554] dark:text-white shadow-xs'
                : 'text-[#172554]/70 dark:text-slate-300'
            }`}
          >
            Ask My Notes
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('pyq')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors ${
              activeTab === 'pyq'
                ? 'bg-white dark:bg-slate-900 text-[#172554] dark:text-white shadow-xs'
                : 'text-[#172554]/70 dark:text-slate-300'
            }`}
          >
            Previous-Year Questions ({workspace.extractedQuestions.length})
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowUpload(true)}
          className="px-4 py-2 text-xs font-semibold text-white bg-[#3157B7] hover:bg-[#172554] rounded-lg inline-flex items-center gap-2 shrink-0"
        >
          <Upload className="w-4 h-4" aria-hidden="true" />
          <span>Upload Files</span>
        </button>
      </div>

      {/* TAB 1: FILES & DOCUMENT VIEWER */}
      {activeTab === 'files' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left File Browser + Folders */}
          <div className="lg:col-span-5 space-y-4 no-print">
            <div className="bg-white dark:bg-slate-900 border border-[#172554]/10 dark:border-slate-800 rounded-xl p-4 space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-2.5 text-[#172554]/45 dark:text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search files, subjects, units, topics..."
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-[#172554]/15 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <select
                  value={subjectFilter}
                  onChange={(e) => setSubjectFilter(e.target.value)}
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-[#172554]/15 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800"
                >
                  <option value="all">All Subjects</option>
                  {workspace.subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.code}
                    </option>
                  ))}
                </select>
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-[#172554]/15 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800"
                >
                  <option value="all">All Categories</option>
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as 'recent' | 'title' | 'favourite')}
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-[#172554]/15 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800"
                >
                  <option value="recent">Recent</option>
                  <option value="title">Title A–Z</option>
                  <option value="favourite">Favourites</option>
                </select>
              </div>

              <div className="divide-y divide-[#172554]/8 dark:divide-slate-800 max-h-[430px] overflow-y-auto">
                {filteredDocs.length === 0 ? (
                  <div className="py-10 text-center text-xs text-[#172554]/60 dark:text-slate-400">
                    No documents match your filter. Upload PDFs, DOCX, TXT, or images to build your archive.
                  </div>
                ) : (
                  filteredDocs.map((doc) => {
                    const active = viewingDoc?.id === doc.id;
                    return (
                      <div
                        key={doc.id}
                        onClick={() => {
                          setViewingDoc(doc);
                          setPdfPage(1);
                          setZoomPercent(100);
                        }}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') setViewingDoc(doc);
                        }}
                        className={`py-3 px-2.5 rounded-lg cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#EAE7FF]/60 dark:bg-[#5546B8]/25'
                            : 'hover:bg-[#FAF9F6] dark:hover:bg-slate-800/60'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#172554] dark:text-white truncate">
                              {doc.title}
                            </div>
                            <div className="text-[11px] text-[#172554]/65 dark:text-slate-400 truncate mt-0.5">
                              {doc.subjectName} · {doc.unitName} · {doc.category}
                            </div>
                            <div className="text-[11px] font-mono-tabular text-[#172554]/55 dark:text-slate-500 mt-0.5">
                              {doc.extension.toUpperCase()} · {formatBytes(doc.sizeBytes)}
                              {doc.isSampleDemo ? ' · Sample Demo' : ' · Private'}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              onClick={() => handleToggleFav(doc)}
                              aria-label="Toggle favourite"
                              className={`p-1 rounded ${
                                doc.favourite
                                  ? 'text-[#B45309]'
                                  : 'text-[#172554]/35 dark:text-slate-500'
                              }`}
                            >
                              <Star className="w-3.5 h-3.5 fill-current" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteDoc(doc.id)}
                              aria-label="Delete document"
                              className="p-1 rounded text-[#B91C1C]/75 hover:text-[#B91C1C]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Folders / Hierarchy Organizer */}
            <div className="bg-white dark:bg-slate-900 border border-[#172554]/10 dark:border-slate-800 rounded-xl p-4 space-y-2.5">
              <div className="text-xs font-bold text-[#172554] dark:text-white">
                Folders ({workspace.profile.semester} Hierarchy)
              </div>
              <div className="space-y-1.5">
                {workspace.folders.map((fld) => (
                  <div key={fld.id} className="flex items-center justify-between gap-2 text-xs">
                    {editingFolderId === fld.id ? (
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          await onSaveFolders(
                            workspace.folders.map((f) =>
                              f.id === fld.id ? { ...f, name: editingFolderName } : f
                            )
                          );
                          setEditingFolderId(null);
                        }}
                        className="flex-1 flex items-center gap-1.5"
                      >
                        <input
                          type="text"
                          value={editingFolderName}
                          onChange={(e) => setEditingFolderName(e.target.value)}
                          className="flex-1 px-2 py-1 text-xs rounded border border-[#3157B7]"
                        />
                        <button type="submit" className="text-xs font-semibold text-[#3157B7]">
                          Save
                        </button>
                      </form>
                    ) : (
                      <>
                        <span className="truncate text-[#172554]/80 dark:text-slate-300">
                          {fld.name}
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingFolderId(fld.id);
                              setEditingFolderName(fld.name);
                            }}
                            className="text-[11px] text-[#3157B7] hover:underline"
                          >
                            Rename
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onSaveFolders(workspace.folders.filter((f) => f.id !== fld.id))
                            }
                            className="text-[11px] text-[#B91C1C] hover:underline"
                          >
                            Remove
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!newFolderName.trim()) return;
                  await onSaveFolders([
                    ...workspace.folders,
                    {
                      id: `fld-${Date.now()}`,
                      name: newFolderName.trim(),
                      subjectId: workspace.subjects[0]?.id || 'general',
                    },
                  ]);
                  setNewFolderName('');
                }}
                className="flex items-center gap-2 pt-1"
              >
                <input
                  type="text"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  placeholder="New folder name..."
                  className="flex-1 px-2.5 py-1.5 text-xs rounded-lg border border-[#172554]/15 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 text-xs font-semibold bg-[#EAE7FF] dark:bg-[#5546B8]/30 text-[#172554] dark:text-white rounded-lg inline-flex items-center gap-1"
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </form>
            </div>
          </div>

          {/* Right Large Document Viewer */}
          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-[#172554]/10 dark:border-slate-800 rounded-xl flex flex-col min-h-[600px] overflow-hidden">
            {!viewingDoc ? (
              <div className="flex-1 flex flex-col items-center justify-center p-10 text-center">
                <FileText className="w-10 h-10 text-[#172554]/35 dark:text-slate-600 mb-3" />
                <p className="text-sm font-semibold">Select a document to inspect</p>
                <p className="text-xs text-[#172554]/60 dark:text-slate-400 mt-1">
                  PDFs, DOCX/TXT notes, and images preview directly here.
                </p>
              </div>
            ) : (
              <>
                {/* Viewer Header */}
                <div className="p-4 border-b border-[#172554]/10 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#172554] dark:text-white truncate">
                      {viewingDoc.title}
                    </div>
                    <div className="text-[11px] text-[#172554]/65 dark:text-slate-400 truncate">
                      {viewingDoc.subjectName} · {viewingDoc.unitName} · {viewingDoc.topicName} · {viewingDoc.academicYear}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 no-print">
                    {viewingDoc.extension === 'pdf' && (
                      <div className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#FAF9F6] dark:bg-slate-800 border border-[#172554]/10 dark:border-slate-700 text-xs">
                        <button
                          type="button"
                          onClick={() => setPdfPage((p) => Math.max(1, p - 1))}
                          aria-label="Previous page"
                          className="p-0.5"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                        </button>
                        <span className="font-mono-tabular">Pg {pdfPage}</span>
                        <button
                          type="button"
                          onClick={() => setPdfPage((p) => p + 1)}
                          aria-label="Next page"
                          className="p-0.5"
                        >
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    {(viewingDoc.extension === 'pdf' ||
                      viewingDoc.extension === 'jpg' ||
                      viewingDoc.extension === 'jpeg' ||
                      viewingDoc.extension === 'png') && (
                      <div className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#FAF9F6] dark:bg-slate-800 border border-[#172554]/10 dark:border-slate-700 text-xs">
                        <button
                          type="button"
                          onClick={() => setZoomPercent((z) => Math.max(50, z - 15))}
                          aria-label="Zoom out"
                          className="p-0.5"
                        >
                          <ZoomOut className="w-3.5 h-3.5" />
                        </button>
                        <span className="font-mono-tabular">{zoomPercent}%</span>
                        <button
                          type="button"
                          onClick={() => setZoomPercent((z) => Math.min(200, z + 15))}
                          aria-label="Zoom in"
                          className="p-0.5"
                        >
                          <ZoomIn className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => handleToggleFav(viewingDoc)}
                      className="px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-[#172554]/15 dark:border-slate-700 inline-flex items-center gap-1"
                    >
                      <Star
                        className={`w-3.5 h-3.5 ${
                          viewingDoc.favourite ? 'fill-[#B45309] text-[#B45309]' : ''
                        }`}
                      />
                      <span>{viewingDoc.favourite ? 'Saved' : 'Favourite'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedNoteIds([viewingDoc.id]);
                        setActiveTab('ask-notes');
                      }}
                      className="px-2.5 py-1.5 text-xs font-semibold text-white bg-[#5546B8] rounded-lg inline-flex items-center gap-1"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Ask AI</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onAskAiFromDoc(viewingDoc)}
                      className="px-2.5 py-1.5 text-xs font-semibold text-[#3157B7] bg-[#EAE7FF]/70 rounded-lg"
                    >
                      Tutor Topic
                    </button>

                    <a
                      href={`/api/documents/${encodeURIComponent(viewingDoc.id)}/content?download=1`}
                      className="p-1.5 rounded-lg border border-[#172554]/15 dark:border-slate-700"
                      title="Download"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </a>

                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="p-1.5 rounded-lg border border-[#172554]/15 dark:border-slate-700"
                      title="Print"
                    >
                      <Printer className="w-3.5 h-3.5" />
                    </button>

                    <label
                      className="p-1.5 rounded-lg border border-[#172554]/15 dark:border-slate-700 cursor-pointer"
                      title="Replace file"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <input
                        type="file"
                        className="hidden"
                        accept=".pdf,.docx,.doc,.txt,.jpg,.jpeg,.png"
                        onChange={(e) => handleReplaceDoc(viewingDoc.id, e.target.files?.[0])}
                      />
                    </label>
                  </div>
                </div>

                {/* In-document search for extracted text */}
                {viewingDoc.extractedText && (
                  <div className="px-4 py-2 bg-[#FAF9F6] dark:bg-slate-800/50 border-b border-[#172554]/8 dark:border-slate-800 flex items-center gap-2 no-print">
                    <Search className="w-3.5 h-3.5 text-[#172554]/50 dark:text-slate-400" />
                    <input
                      type="text"
                      value={docSearchTerm}
                      onChange={(e) => setDocSearchTerm(e.target.value)}
                      placeholder="Search inside document text..."
                      className="flex-1 bg-transparent text-xs focus:outline-none"
                    />
                  </div>
                )}

                {/* Viewer Body */}
                <div className="flex-1 bg-[#FAF9F6] dark:bg-slate-950 p-4 overflow-auto">
                  {viewingDoc.extension === 'pdf' ? (
                    <div className="space-y-3 h-full flex flex-col">
                      <div className="flex-1 min-h-[460px] rounded-lg overflow-hidden border border-[#172554]/10 dark:border-slate-800 bg-white">
                        <iframe
                          key={`${viewingDoc.id}-${pdfPage}-${zoomPercent}`}
                          title={viewingDoc.title}
                          src={`/api/documents/${encodeURIComponent(viewingDoc.id)}/content#page=${pdfPage}&zoom=${zoomPercent}`}
                          className="w-full h-[480px]"
                        />
                      </div>
                      {docSearchTerm.trim() && viewingDoc.extractedText && (
                        <div className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-[#172554]/10 text-xs">
                          <div className="font-semibold mb-1">Matching Text Preview:</div>
                          <p className="text-[#172554]/80 dark:text-slate-300">
                            {viewingDoc.extractedText
                              .split('.')
                              .filter((line) =>
                                line.toLowerCase().includes(docSearchTerm.toLowerCase())
                              )
                              .join('. ') || 'No direct keyword match in summary text.'}
                          </p>
                        </div>
                      )}
                    </div>
                  ) : ['jpg', 'jpeg', 'png'].includes(viewingDoc.extension) ? (
                    <div className="flex items-center justify-center min-h-[440px]">
                      <img
                        src={`/api/documents/${encodeURIComponent(viewingDoc.id)}/content`}
                        alt={viewingDoc.title}
                        style={{ width: `${zoomPercent}%`, maxWidth: 'none' }}
                        className="rounded-lg border border-[#172554]/10 object-contain"
                      />
                    </div>
                  ) : viewingDoc.extractedText ? (
                    <div className="bg-white dark:bg-slate-900 border border-[#172554]/10 dark:border-slate-800 rounded-lg p-6 text-sm leading-relaxed whitespace-pre-wrap font-sans">
                      {docSearchTerm.trim()
                        ? viewingDoc.extractedText
                            .split('\n')
                            .filter((line) =>
                              line.toLowerCase().includes(docSearchTerm.toLowerCase())
                            )
                            .join('\n') || 'No matching lines found.'
                        : viewingDoc.extractedText}
                    </div>
                  ) : (
                    <div className="py-16 text-center space-y-3">
                      <p className="text-sm font-semibold">
                        Direct browser preview is unavailable for .{viewingDoc.extension.toUpperCase()} files.
                      </p>
                      <a
                        href={`/api/documents/${encodeURIComponent(viewingDoc.id)}/content?download=1`}
                        className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#3157B7] rounded-lg"
                      >
                        <ExternalLink className="w-4 h-4" />
                        <span>Download {viewingDoc.originalFilename}</span>
                      </a>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: ASK MY NOTES */}
      {activeTab === 'ask-notes' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-[#172554]/10 dark:border-slate-800 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-[#172554] dark:text-white">
              Select Source Files ({selectedNoteIds.length} chosen)
            </h3>
            <p className="text-xs text-[#172554]/65 dark:text-slate-400">
              AI answers strictly from the files checked below and cites exact filenames and pages.
            </p>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {workspace.documents.map((doc) => {
                const checked = selectedNoteIds.includes(doc.id);
                return (
                  <label
                    key={doc.id}
                    className={`p-3 rounded-lg border flex items-start gap-2.5 cursor-pointer text-xs ${
                      checked
                        ? 'bg-[#EAE7FF]/45 dark:bg-[#5546B8]/25 border-[#5546B8]'
                        : 'bg-[#FAF9F6] dark:bg-slate-800/60 border-[#172554]/10 dark:border-slate-700'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setSelectedNoteIds((prev) =>
                          prev.includes(doc.id)
                            ? prev.filter((i) => i !== doc.id)
                            : [...prev, doc.id]
                        )
                      }
                      className="mt-0.5 rounded border-[#5546B8]"
                    />
                    <div className="min-w-0">
                      <div className="font-bold truncate">{doc.title}</div>
                      <div className="text-[11px] text-[#172554]/65 dark:text-slate-400">
                        {doc.originalFilename} · {doc.category}
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-[#172554]/10 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <div>
              <h3 className="text-base font-bold text-[#172554] dark:text-white">
                Ask My Notes
              </h3>
              <p className="text-xs text-[#172554]/65 dark:text-slate-400">
                Grounded Q&A using your uploaded PDFs, notes, and previous-year papers.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {[
                'Summarize this chapter',
                'Explain Unit 2 in simple English',
                'Find definitions in my notes',
                'Find questions about inheritance',
                'Create a 10-mark answer from my notes',
                'Generate a quiz from this PDF',
                'Find repeated questions in my uploaded papers',
                'Create flashcards from this chapter',
              ].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  disabled={askingNotes}
                  onClick={() => handleAskNotes(preset)}
                  className="px-3 py-1.5 text-xs font-medium bg-[#FAF9F6] dark:bg-slate-800 border border-[#172554]/12 dark:border-slate-700 hover:border-[#3157B7] rounded-lg transition-colors"
                >
                  {preset}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAskNotes();
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={notesQuestion}
                onChange={(e) => setNotesQuestion(e.target.value)}
                placeholder="Ask a question grounded in your selected files..."
                className="flex-1 px-4 py-2.5 text-sm rounded-lg border border-[#172554]/15 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800"
              />
              <button
                type="submit"
                disabled={askingNotes || selectedNoteIds.length === 0}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-[#3157B7] hover:bg-[#172554] rounded-lg inline-flex items-center gap-2 disabled:opacity-50"
              >
                {askingNotes && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Ask Sources</span>
              </button>
            </form>

            {notesError && (
              <div className="p-3.5 rounded-lg bg-[#FEE2E2] text-[#991B1B] text-sm">
                {notesError}
              </div>
            )}

            {notesAnswer && (
              <div className="space-y-4 pt-2">
                <div
                  className={`p-4 rounded-xl border ${
                    notesAnswer.groundedInFiles
                      ? 'bg-[#FAF9F6] dark:bg-slate-800/70 border-[#172554]/10 dark:border-slate-700'
                      : 'bg-[#F4E5C5]/60 dark:bg-amber-950/30 border-[#B45309]/25'
                  }`}
                >
                  <div className="text-xs font-bold text-[#5546B8] dark:text-[#C4B5FD] mb-2">
                    {notesAnswer.groundedInFiles
                      ? 'Answer Verified Against Selected Documents'
                      : 'Not Covered in Selected Documents'}
                  </div>
                  <div className="text-sm leading-relaxed whitespace-pre-wrap">
                    {notesAnswer.answer}
                  </div>
                </div>

                {notesAnswer.citations.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-xs font-bold text-[#172554] dark:text-white">
                      Source References
                    </div>
                    {notesAnswer.citations.map((c, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-lg bg-white dark:bg-slate-800 border border-[#172554]/10 dark:border-slate-700 text-xs"
                      >
                        <div className="font-bold text-[#3157B7] dark:text-blue-400">
                          {c.filename} · {c.pageOrSection}
                        </div>
                        <p className="text-[#172554]/75 dark:text-slate-300 mt-1">
                          &ldquo;{c.excerpt}&rdquo;
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: PREVIOUS-YEAR QUESTIONS (PYQ) */}
      {activeTab === 'pyq' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-[#172554]/10 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <div>
              <h3 className="text-sm font-bold text-[#172554] dark:text-white">
                Analyze Uploaded Papers
              </h3>
              <p className="text-xs text-[#172554]/65 dark:text-slate-400 mt-1">
                Select papers to extract questions and count observed topic frequency across only your uploaded files.
              </p>
            </div>

            <div className="space-y-2 max-h-72 overflow-y-auto">
              {workspace.documents.map((doc) => {
                const checked = selectedPyqDocIds.includes(doc.id);
                return (
                  <label
                    key={doc.id}
                    className="p-2.5 rounded-lg border border-[#172554]/10 dark:border-slate-700 flex items-start gap-2 text-xs cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setSelectedPyqDocIds((prev) =>
                          prev.includes(doc.id)
                            ? prev.filter((i) => i !== doc.id)
                            : [...prev, doc.id]
                        )
                      }
                      className="mt-0.5 rounded"
                    />
                    <div className="min-w-0">
                      <div className="font-semibold truncate">{doc.title}</div>
                      <div className="text-[11px] text-[#172554]/60 dark:text-slate-400">
                        {doc.academicYear} · {doc.category}
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>

            <button
              type="button"
              disabled={analyzingPyq || selectedPyqDocIds.length === 0}
              onClick={handleRunPyqAnalysis}
              className="w-full py-2.5 text-xs font-semibold text-white bg-[#3157B7] hover:bg-[#172554] rounded-lg inline-flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {analyzingPyq && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>
                {analyzingPyq
                  ? 'Extracting Questions...'
                  : `Extract & Find Repeats (${selectedPyqDocIds.length} papers)`}
              </span>
            </button>

            {pyqError && (
              <div className="p-3 rounded-lg bg-[#FEE2E2] text-[#991B1B] text-xs">{pyqError}</div>
            )}
          </div>

          <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-[#172554]/10 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-[#172554] dark:text-white">
                  Extracted Questions & Observed Frequencies
                </h3>
                <p className="text-xs text-[#172554]/65 dark:text-slate-400">
                  Based on {pyqCount} uploaded paper(s). Frequencies reflect observed appearances only—no exam guarantees.
                </p>
              </div>
              <select
                value={pyqFilterSubject}
                onChange={(e) => setPyqFilterSubject(e.target.value)}
                className="px-3 py-1.5 text-xs rounded-lg border border-[#172554]/15 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800"
              >
                <option value="all">All Subjects</option>
                {workspace.subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            {workspace.extractedQuestions.length === 0 ? (
              <div className="py-12 text-center text-sm text-[#172554]/60 dark:text-slate-400">
                No PYQ questions extracted yet. Select papers on the left and click Extract.
              </div>
            ) : (
              <div className="divide-y divide-[#172554]/8 dark:divide-slate-800">
                {workspace.extractedQuestions
                  .filter((q) => pyqFilterSubject === 'all' || q.subjectId === pyqFilterSubject)
                  .sort((a, b) => b.frequencyObserved - a.frequencyObserved)
                  .map((q) => (
                    <div key={q.id} className="py-3.5 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#172554]/65 dark:text-slate-400">
                        <span>
                          {q.subjectName} · {q.unitName} · {q.topicName}
                        </span>
                        <span className="font-mono-tabular font-bold text-[#5546B8] dark:text-[#C4B5FD]">
                          Observed in {q.frequencyObserved} paper{q.frequencyObserved > 1 ? 's' : ''}
                          {q.marks ? ` · ${q.marks}` : ''}
                        </span>
                      </div>
                      <p className="text-sm font-medium text-[#172554] dark:text-white">
                        {q.questionText}
                      </p>
                      <div className="text-[11px] text-[#172554]/55 dark:text-slate-400">
                        Sources: {q.appearsInDocuments.join(', ')}
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Upload Modal */}
      {showUpload && (
        <div
          className="fixed inset-0 z-50 bg-[#172554]/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleUploadSubmit}
            className="bg-white dark:bg-slate-900 border border-[#172554]/15 dark:border-slate-700 rounded-2xl max-w-xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">Upload Academic Materials</h3>
              <button
                type="button"
                onClick={() => setShowUpload(false)}
                aria-label="Close upload dialog"
                className="p-1.5 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Drag and Drop Zone */}
            <label
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (e.dataTransfer.files.length > 0) {
                  setUploadFilesList(Array.from(e.dataTransfer.files));
                }
              }}
              className="block p-6 rounded-xl border-2 border-dashed border-[#3157B7]/40 bg-[#FAF9F6] dark:bg-slate-800/60 text-center cursor-pointer hover:border-[#3157B7]"
            >
              <Upload className="w-6 h-6 text-[#3157B7] mx-auto mb-2" />
              <div className="text-sm font-semibold">
                Drop files here or click to browse
              </div>
              <div className="text-xs text-[#172554]/60 dark:text-slate-400 mt-1">
                Supports PDF, DOCX, DOC, TXT, JPG, PNG (up to 20 MB per file, multiple allowed)
              </div>
              <input
                type="file"
                multiple
                accept=".pdf,.docx,.doc,.txt,.jpg,.jpeg,.png"
                className="hidden"
                onChange={(e) =>
                  setUploadFilesList(e.target.files ? Array.from(e.target.files) : [])
                }
              />
            </label>

            {uploadFilesList.length > 0 && (
              <div className="text-xs space-y-1">
                {uploadFilesList.map((f, idx) => (
                  <div key={idx} className="flex items-center justify-between px-3 py-1.5 rounded bg-[#EAE7FF]/45 dark:bg-slate-800">
                    <span className="truncate">{f.name}</span>
                    <span className="font-mono-tabular shrink-0 ml-2">{formatBytes(f.size)}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block sm:col-span-2">
                <span className="text-xs font-semibold">Document Title (for single upload)</span>
                <input
                  type="text"
                  value={uploadTitle}
                  onChange={(e) => setUploadTitle(e.target.value)}
                  placeholder="Optional custom title"
                  className="mt-1 w-full px-3 py-2 text-xs rounded-lg border border-[#172554]/15 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold">Subject</span>
                <select
                  value={uploadSubjectId}
                  onChange={(e) => setUploadSubjectId(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-xs rounded-lg border border-[#172554]/15 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800"
                >
                  {workspace.subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                  <option value="general">General</option>
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-semibold">Category</span>
                <select
                  value={uploadCategory}
                  onChange={(e) => setUploadCategory(e.target.value as DocumentCategory)}
                  className="mt-1 w-full px-3 py-2 text-xs rounded-lg border border-[#172554]/15 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-semibold">Unit</span>
                <input
                  type="text"
                  value={uploadUnit}
                  onChange={(e) => setUploadUnit(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-xs rounded-lg border border-[#172554]/15 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold">Topic</span>
                <input
                  type="text"
                  value={uploadTopic}
                  onChange={(e) => setUploadTopic(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-xs rounded-lg border border-[#172554]/15 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold">Academic Year</span>
                <input
                  type="text"
                  value={uploadYear}
                  onChange={(e) => setUploadYear(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-xs rounded-lg border border-[#172554]/15 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800"
                />
              </label>

              {uploadCategory === 'Previous-Year Questions' && (
                <label className="block">
                  <span className="text-xs font-semibold">Examination Type</span>
                  <input
                    type="text"
                    value={uploadExamType}
                    onChange={(e) => setUploadExamType(e.target.value)}
                    placeholder="Mid-Semester / End-Semester"
                    className="mt-1 w-full px-3 py-2 text-xs rounded-lg border border-[#172554]/15 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800"
                  />
                </label>
              )}

              <label className="block sm:col-span-2">
                <span className="text-xs font-semibold">Description</span>
                <textarea
                  rows={2}
                  value={uploadDesc}
                  onChange={(e) => setUploadDesc(e.target.value)}
                  placeholder="Brief note about what this file covers..."
                  className="mt-1 w-full px-3 py-2 text-xs rounded-lg border border-[#172554]/15 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800"
                />
              </label>
            </div>

            {uploading && (
              <div className="w-full h-2 rounded-full bg-[#FAF9F6] overflow-hidden">
                <div
                  className="h-full bg-[#3157B7] transition-all"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            )}

            {uploadError && (
              <div className="p-3 rounded-lg bg-[#FEE2E2] text-[#991B1B] text-xs">
                {uploadError}
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowUpload(false)}
                className="px-4 py-2 text-xs font-semibold text-[#172554]/70 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={uploading}
                className="px-5 py-2 text-xs font-semibold text-white bg-[#3157B7] rounded-lg inline-flex items-center gap-1.5"
              >
                {uploading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Upload Private File(s)</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
