import type { StudySession, WorkspaceState } from '../types/academic';

function escapeCsv(val: string | number | undefined): string {
  const str = String(val ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadWeeklyScheduleCsv(sessions: StudySession[], semesterLabel: string): void {
  const headers = [
    'Day',
    'Date',
    'Start Time',
    'Duration (mins)',
    'Subject',
    'Unit',
    'Topic',
    'Type',
    'Priority',
    'Status',
  ];
  const rows = sessions.map((s) =>
    [
      s.day,
      s.date,
      s.startTime,
      s.durationMinutes,
      s.subjectName,
      s.unitName,
      s.topicName,
      s.kind,
      s.priority,
      s.status,
    ]
      .map(escapeCsv)
      .join(',')
  );

  const csvContent = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `semester-sprint-schedule-${semesterLabel.toLowerCase().replace(/\s+/g, '-')}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadWorkspaceBackupJson(state: WorkspaceState): void {
  const blob = new Blob([JSON.stringify(state, null, 2)], {
    type: 'application/json;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `semester-sprint-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function printCurrentView(): void {
  window.print();
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
