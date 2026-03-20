import { apiRequest, apiRequestBlob } from './api';

export type ApiSemanticChange = {
  old: string;
  new: string;
  type: string;
  comment: string;
};

export type ApiCompareResponse = {
  comment: string;
  links: string;
  translate: string;
  changes: ApiSemanticChange[];
};

export type ApiDocumentVersionShort = {
  id: number;
  document_id: number;
  filename: string;
  created_at: string;
};

export type ApiDocumentVersionRead = ApiDocumentVersionShort & {
  structural_changes?: unknown | null;
  semantic_changes?: unknown | null;
};

export type ApiDocumentRead = {
  id: number;
  owner_id?: number | null;
  name: string;
  created_at: string;
  versions?: ApiDocumentVersionShort[];
};

export type ApiChatResponse = {
  ans: string;
};

export type ApiDocReportDetail = {
  part: string;
  comment: string;
  type: string;
};

export type ApiDocReportResponse = {
  comment: string;
  details: ApiDocReportDetail[];
};

export type ApiDocumentReport = {
  blob: Blob;
  fileName: string | null;
  contentType: string | null;
};

type CreateDocumentParams = {
  owner_id?: number | null;
  name?: string | null;
};

const DOCX_MIME_TYPE =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

const TEXT_BASED_EXTENSIONS = new Set([
  'csv',
  'htm',
  'html',
  'json',
  'md',
  'txt',
  'xml',
]);

function getFileExtension(fileName: string) {
  const extension = fileName.split('.').pop();
  return extension ? extension.toLowerCase() : '';
}

function normalizeExtractedText(value: string) {
  return value
    .replace(/\u0000/g, '')
    .replace(/\u00a0/g, ' ')
    .replace(/\r\n?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function extractParagraphText(node: Element): string {
  const parts: string[] = [];

  Array.from(node.childNodes).forEach((childNode) => {
    if (childNode.nodeType !== Node.ELEMENT_NODE) {
      return;
    }

    const element = childNode as Element;

    if (element.localName === 't') {
      parts.push(element.textContent ?? '');
      return;
    }

    if (element.localName === 'tab') {
      parts.push('\t');
      return;
    }

    if (element.localName === 'br' || element.localName === 'cr') {
      parts.push('\n');
      return;
    }

    parts.push(extractParagraphText(element));
  });

  return parts.join('');
}

async function extractTextFromDocx(file: File) {
  const { default: JSZip } = await import('jszip');
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const documentXml = await zip.file('word/document.xml')?.async('string');

  if (!documentXml) {
    throw new Error('Не удалось прочитать содержимое DOCX-файла');
  }

  const xmlDocument = new DOMParser().parseFromString(documentXml, 'application/xml');
  const parserError = xmlDocument.querySelector('parsererror');

  if (parserError) {
    throw new Error('Не удалось разобрать структуру DOCX-файла');
  }

  const paragraphs = Array.from(xmlDocument.getElementsByTagNameNS('*', 'p'))
    .map((paragraph) => normalizeExtractedText(extractParagraphText(paragraph)))
    .filter(Boolean);

  if (paragraphs.length === 0) {
    const fallbackText = normalizeExtractedText(
      Array.from(xmlDocument.getElementsByTagNameNS('*', 't'))
        .map((node) => node.textContent ?? '')
        .join(' '),
    );

    if (!fallbackText) {
      throw new Error('В DOCX-файле не найден текст для анализа');
    }

    return fallbackText;
  }

  return paragraphs.join('\n\n');
}

export async function extractDocumentText(file: File) {
  if (file.type === DOCX_MIME_TYPE || getFileExtension(file.name) === 'docx') {
    return extractTextFromDocx(file);
  }

  const extension = getFileExtension(file.name);
  const isTextFile =
    file.type.startsWith('text/') ||
    file.type === 'application/json' ||
    file.type === 'application/xml' ||
    TEXT_BASED_EXTENSIONS.has(extension);

  if (isTextFile) {
    const text = normalizeExtractedText(await file.text());

    if (!text) {
      throw new Error('Файл пустой или не содержит текста для анализа');
    }

    return text;
  }

  throw new Error('Для проверки сейчас поддерживаются DOCX и текстовые файлы');
}

function parseFileNameFromContentDisposition(contentDisposition: string | null) {
  if (!contentDisposition) {
    return null;
  }

  const encodedMatch = contentDisposition.match(/filename\*\s*=\s*UTF-8''([^;]+)/i);

  if (encodedMatch?.[1]) {
    try {
      return decodeURIComponent(encodedMatch[1].trim().replace(/^"+|"+$/g, ''));
    } catch {
      return encodedMatch[1].trim().replace(/^"+|"+$/g, '');
    }
  }

  const plainMatch = contentDisposition.match(/filename\s*=\s*("?)([^";]+)\1/i);

  if (plainMatch?.[2]) {
    return plainMatch[2].trim();
  }

  return null;
}

async function uploadFile<T>(path: string, file: File) {
  const formData = new FormData();
  formData.set('file', file);

  return apiRequest<T>(path, {
    method: 'POST',
    body: formData,
  });
}

export async function getAllDocuments() {
  return apiRequest<ApiDocumentRead[]>('/documents/');
}

export async function createDocument(payload: CreateDocumentParams) {
  return apiRequest<ApiDocumentRead>('/documents/', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function getDocumentHistory(documentId: number) {
  return apiRequest<ApiDocumentVersionRead[]>(`/documents/${documentId}/versions/`);
}

export async function createDocumentVersion(documentId: number, file: File) {
  return uploadFile<ApiDocumentVersionShort>(`/documents/${documentId}/versions/`, file);
}

export async function compareFileWithLastVersion(documentId: number, file: File) {
  return uploadFile<ApiCompareResponse>(`/documents/${documentId}/compare/`, file);
}

export async function addLpa(lpa: string) {
  return apiRequest<unknown>('/documents/add_lpa', {
    method: 'POST',
    body: JSON.stringify({ lpa }),
  });
}

export async function chatWithDocuments(message: string) {
  return apiRequest<ApiChatResponse>('/documents/chat', {
    method: 'POST',
    body: JSON.stringify({ mess: message }),
  });
}

export async function createDocReport(doc: string) {
  return apiRequest<ApiDocReportResponse>('/documents/doc_report', {
    method: 'POST',
    body: JSON.stringify({ doc }),
  });
}

export async function getDocumentReport(documentId: number) {
  const { blob, response } = await apiRequestBlob(`/documents/${documentId}/report/`, {
    headers: {
      Accept:
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document, application/octet-stream, application/json',
    },
  });

  return {
    blob,
    fileName: parseFileNameFromContentDisposition(
      response.headers.get('content-disposition'),
    ),
    contentType: response.headers.get('content-type'),
  } satisfies ApiDocumentReport;
}
