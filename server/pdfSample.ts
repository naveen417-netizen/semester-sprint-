function escapePdfText(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

/**
 * Generates a valid, multi-page PDF 1.4 document buffer with real selectable text.
 * Used only for seeding clearly labeled Sample Demo academic materials on first boot.
 */
export function buildSamplePdfBuffer(pages: Array<{ title: string; lines: string[] }>): Buffer {
  const objects: string[] = [];

  // 1: Catalog
  objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  // 2: Pages (kids filled after knowing page obj ids)
  const pageCount = pages.length;
  const fontObjId = 3 + pageCount * 2;
  const pageIds: number[] = [];
  for (let i = 0; i < pageCount; i++) {
    pageIds.push(3 + i * 2);
  }
  objects.push(
    `2 0 obj\n<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageCount} >>\nendobj\n`
  );

  // Page + Content objects
  for (let i = 0; i < pageCount; i++) {
    const pageObjId = 3 + i * 2;
    const contentObjId = 4 + i * 2;
    const page = pages[i];

    const streamLines: string[] = ['BT', '/F1 15 Tf', '56 750 Td'];
    streamLines.push(`(${escapePdfText(page.title)}) Tj`);
    streamLines.push('/F1 10.5 Tf', '0 -24 Td', '15 TL');
    for (const line of page.lines) {
      streamLines.push(`(${escapePdfText(line)}) Tj T*`);
    }
    streamLines.push(`0 -20 Td /F1 9 Tf (Page ${i + 1} of ${pageCount} — Sample Demo Document) Tj`);
    streamLines.push('ET');
    const contentStream = streamLines.join('\n');

    objects.push(
      `${pageObjId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${fontObjId} 0 R >> >> /Contents ${contentObjId} 0 R >>\nendobj\n`
    );
    objects.push(
      `${contentObjId} 0 obj\n<< /Length ${Buffer.byteLength(contentStream, 'utf8')} >>\nstream\n${contentStream}\nendstream\nendobj\n`
    );
  }

  // Font object
  objects.push(
    `${fontObjId} 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n`
  );

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }

  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, 'utf8');
}
