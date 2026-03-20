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

export type ApiDocumentReport = {
  blob: Blob;
  fileName: string | null;
  contentType: string | null;
};

type CreateDocumentParams = {
  owner_id?: number | null;
  name?: string | null;
};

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
