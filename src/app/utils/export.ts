import { saveAs } from 'file-saver';
import { getDocumentReport } from './documents';

function sanitizeFileNamePart(value: string) {
  return value
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildFallbackReportName(documentName?: string) {
  const safeDocumentName = sanitizeFileNamePart(documentName?.trim() || 'document');

  return `${safeDocumentName || 'document'}_report.docx`;
}

export async function downloadDocumentReport(
  documentId: number,
  documentName?: string,
) {
  const report = await getDocumentReport(documentId);

  saveAs(report.blob, report.fileName || buildFallbackReportName(documentName));
}
