import { Change, ComparisonData, Repository, RepositoryDocument } from '../types';
import { ApiError, apiRequest } from './api';

type ApiSemanticChange = {
  old: string;
  new: string;
  type: string;
  comment: string;
};

type ApiCompareResponse = {
  comment: string;
  links: string;
  translate: string;
  changes: ApiSemanticChange[];
};

type ApiDocumentVersionRead = {
  id: number;
  document_id: number;
  raw_text: string;
  structural_changes?: unknown;
  semantic_changes?: unknown;
};

type ApiDocumentVersionShort = {
  id: number;
  document_id: number;
  raw_text: string;
};

type ApiDocumentRead = {
  id: number;
  owner_id?: number | null;
  versions?: ApiDocumentVersionRead[];
};

type StoredVersionMetadata = {
  name?: string;
  uploadedAt?: string;
  sizeKb?: number;
  mimeType?: string;
  compareResponse?: ApiCompareResponse | null;
};

type StoredDocumentMetadata = {
  name?: string;
  createdAt?: string;
  versions?: Record<string, StoredVersionMetadata>;
};

type StoredMetadata = {
  documents: Record<string, StoredDocumentMetadata>;
};

const METADATA_STORAGE_KEY = 'document-repository-ui-metadata';

function createEmptyMetadata(): StoredMetadata {
  return { documents: {} };
}

function getStoredMetadata(): StoredMetadata {
  if (typeof window === 'undefined') {
    return createEmptyMetadata();
  }

  const rawValue = window.localStorage.getItem(METADATA_STORAGE_KEY);

  if (!rawValue) {
    return createEmptyMetadata();
  }

  try {
    const parsedValue = JSON.parse(rawValue) as StoredMetadata;

    if (parsedValue && typeof parsedValue === 'object' && parsedValue.documents) {
      return parsedValue;
    }
  } catch {
    return createEmptyMetadata();
  }

  return createEmptyMetadata();
}

function saveStoredMetadata(metadata: StoredMetadata) {
  if (typeof window === 'undefined') {
    return;
  }

  window.localStorage.setItem(METADATA_STORAGE_KEY, JSON.stringify(metadata));
}

function updateStoredMetadata(
  updater: (metadata: StoredMetadata) => StoredMetadata,
) {
  const currentMetadata = getStoredMetadata();
  const nextMetadata = updater(currentMetadata);
  saveStoredMetadata(nextMetadata);
}

function getDocumentMetadata(documentId: number | string): StoredDocumentMetadata {
  const metadata = getStoredMetadata();
  return metadata.documents[String(documentId)] ?? {};
}

function saveDocumentMetadata(
  documentId: number | string,
  partialMetadata: Partial<StoredDocumentMetadata>,
) {
  updateStoredMetadata((metadata) => {
    const documentKey = String(documentId);
    const currentDocument = metadata.documents[documentKey] ?? {};

    return {
      documents: {
        ...metadata.documents,
        [documentKey]: {
          ...currentDocument,
          ...partialMetadata,
          versions: {
            ...(currentDocument.versions ?? {}),
            ...(partialMetadata.versions ?? {}),
          },
        },
      },
    };
  });
}

function saveVersionMetadata(
  documentId: number | string,
  versionId: number | string,
  file: File,
  compareResponse: ApiCompareResponse | null,
) {
  const uploadedAt = new Date().toISOString();
  const versionKey = String(versionId);
  const documentMetadata = getDocumentMetadata(documentId);

  saveDocumentMetadata(documentId, {
    versions: {
      ...(documentMetadata.versions ?? {}),
      [versionKey]: {
        ...documentMetadata.versions?.[versionKey],
        name: file.name,
        uploadedAt,
        sizeKb: Math.max(1, Math.round(file.size / 1024)),
        mimeType: file.type || undefined,
        compareResponse,
      },
    },
  });
}

function sortRepositories(repositories: Repository[]) {
  return [...repositories].sort((left, right) => {
    const leftTimestamp = left.updatedAt
      ? new Date(left.updatedAt).getTime()
      : Number(left.documents[left.documents.length - 1]?.id ?? 0);
    const rightTimestamp = right.updatedAt
      ? new Date(right.updatedAt).getTime()
      : Number(right.documents[right.documents.length - 1]?.id ?? 0);

    return rightTimestamp - leftTimestamp;
  });
}

function buildSummary(versionCount: number) {
  if (versionCount > 1) {
    return 'История версий и сравнение последних редакций';
  }

  return 'Репозиторий создан, ожидает вторую версию для первого сравнения.';
}

function estimateSizeKb(rawText: string) {
  return Math.max(1, Math.round(new Blob([rawText]).size / 1024));
}

function buildFallbackRepositoryName(documentId: number) {
  return `Документ #${documentId}`;
}

function buildFallbackVersionName(index: number) {
  return `Версия ${index + 1}`;
}

function parseDocumentId(value: string) {
  const parsedValue = Number(value);

  if (!Number.isInteger(parsedValue) || parsedValue <= 0) {
    return null;
  }

  return parsedValue;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isSemanticChange(value: unknown): value is ApiSemanticChange {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.old === 'string' &&
    typeof value.new === 'string' &&
    typeof value.type === 'string' &&
    typeof value.comment === 'string'
  );
}

function extractSemanticChanges(
  value: unknown,
  depth = 0,
): ApiSemanticChange[] {
  if (depth > 4 || value == null) {
    return [];
  }

  if (Array.isArray(value)) {
    return value.filter(isSemanticChange);
  }

  if (!isRecord(value)) {
    return [];
  }

  if (Array.isArray(value.changes)) {
    return value.changes.filter(isSemanticChange);
  }

  return Object.values(value).flatMap((nestedValue) =>
    extractSemanticChanges(nestedValue, depth + 1),
  );
}

function formatChangeType(type: string) {
  const normalizedType = type
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!normalizedType) {
    return '';
  }

  return normalizedType.charAt(0).toUpperCase() + normalizedType.slice(1);
}

function detectRiskLevel(change: ApiSemanticChange): Change['riskLevel'] {
  const haystack = `${change.type} ${change.comment} ${change.old} ${change.new}`.toLowerCase();

  if (
    /(delete|remove|drop|обязан|запрещ|штраф|санкц|ответствен|крит|danger)/.test(
      haystack,
    )
  ) {
    return 'danger';
  }

  if (/(safe|уточн|редакц|формат|добав)/.test(haystack)) {
    return 'safe';
  }

  return 'warning';
}

function buildRecommendation(
  riskLevel: Change['riskLevel'],
  changeComment: string,
  generalComment?: string,
) {
  const message = changeComment.trim() || generalComment?.trim();

  if (message) {
    return message;
  }

  if (riskLevel === 'danger') {
    return 'Рекомендуется обязательная юридическая проверка перед публикацией новой редакции.';
  }

  if (riskLevel === 'safe') {
    return 'Изменение выглядит нейтральным, но его стоит проверить в контексте всего документа.';
  }

  return 'Проверьте изменение и при необходимости согласуйте его с юристом.';
}

function mapSemanticChangeToUi(
  change: ApiSemanticChange,
  index: number,
  generalComment?: string,
): Change {
  const riskLevel = detectRiskLevel(change);
  const section = formatChangeType(change.type) || `Изменение ${index + 1}`;
  const description =
    change.comment.trim() ||
    generalComment?.trim() ||
    `Найдено изменение типа "${section.toLowerCase()}".`;

  return {
    section,
    oldText: change.old.trim() || '—',
    newText: change.new.trim() || '—',
    riskLevel,
    description,
    recommendation: buildRecommendation(riskLevel, change.comment, generalComment),
  };
}

function mapCompareResponseToChanges(compareResponse: ApiCompareResponse) {
  return compareResponse.changes.map((change, index) =>
    mapSemanticChangeToUi(change, index, compareResponse.comment),
  );
}

function getVersionChanges(
  version: ApiDocumentVersionRead,
  versionMetadata?: StoredVersionMetadata,
) {
  if (versionMetadata?.compareResponse) {
    return mapCompareResponseToChanges(versionMetadata.compareResponse);
  }

  const semanticChanges = extractSemanticChanges(version.semantic_changes);

  if (semanticChanges.length > 0) {
    return semanticChanges.map((change, index) => mapSemanticChangeToUi(change, index));
  }

  const structuralChanges = extractSemanticChanges(version.structural_changes);

  return structuralChanges.map((change, index) => mapSemanticChangeToUi(change, index));
}

function mapVersionToDocument(
  version: ApiDocumentVersionRead,
  index: number,
  versionMetadata?: StoredVersionMetadata,
): RepositoryDocument {
  return {
    id: String(version.id),
    name: versionMetadata?.name || buildFallbackVersionName(index),
    uploadedAt: versionMetadata?.uploadedAt ?? null,
    sizeKb: versionMetadata?.sizeKb ?? estimateSizeKb(version.raw_text),
    mimeType: versionMetadata?.mimeType,
    changes: getVersionChanges(version, versionMetadata),
  };
}

function mapDocumentToRepository(document: ApiDocumentRead): Repository {
  const documentMetadata = getDocumentMetadata(document.id);
  const versions = [...(document.versions ?? [])].sort((left, right) => left.id - right.id);
  const documents = versions.map((version, index) =>
    mapVersionToDocument(version, index, documentMetadata.versions?.[String(version.id)]),
  );

  return {
    id: String(document.id),
    name: documentMetadata.name?.trim() || buildFallbackRepositoryName(document.id),
    summary: buildSummary(documents.length),
    createdAt: documentMetadata.createdAt ?? documents[0]?.uploadedAt ?? null,
    updatedAt: documents[documents.length - 1]?.uploadedAt ?? null,
    documents,
  };
}

async function uploadFile<T>(path: string, file: File) {
  const formData = new FormData();
  formData.set('file', file);

  return apiRequest<T>(path, {
    method: 'POST',
    body: formData,
  });
}

async function safeCompareFileWithLastVersion(documentId: number, file: File) {
  try {
    return await uploadFile<ApiCompareResponse>(`/documents/${documentId}/compare/`, file);
  } catch (error) {
    if (
      error instanceof ApiError &&
      [400, 404, 409, 422].includes(error.status)
    ) {
      return null;
    }

    throw error;
  }
}

export async function getRepositories() {
  const documents = await apiRequest<ApiDocumentRead[]>('/documents/');

  return sortRepositories(documents.map(mapDocumentToRepository));
}

export async function getRepositoryById(id: string) {
  const documentId = parseDocumentId(id);

  if (!documentId) {
    return null;
  }

  try {
    const versions = await apiRequest<ApiDocumentVersionRead[]>(
      `/documents/${documentId}/versions/`,
    );

    return mapDocumentToRepository({
      id: documentId,
      owner_id: null,
      versions,
    });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return null;
    }

    throw error;
  }
}

export async function createRepository(params: { name?: string; files: File[] }) {
  const fallbackName =
    params.files[0]?.name.replace(/\.[^.]+$/, '') || 'Новый репозиторий';
  const document = await apiRequest<ApiDocumentRead>('/documents/', {
    method: 'POST',
    body: JSON.stringify({
      owner_id: null,
    }),
  });

  saveDocumentMetadata(document.id, {
    name: params.name?.trim() || fallbackName,
    createdAt: new Date().toISOString(),
  });

  for (let index = 0; index < params.files.length; index += 1) {
    const file = params.files[index];
    const compareResponse =
      index === 0
        ? null
        : await safeCompareFileWithLastVersion(document.id, file);
    const createdVersion = await uploadFile<ApiDocumentVersionShort>(
      `/documents/${document.id}/versions/`,
      file,
    );

    saveVersionMetadata(document.id, createdVersion.id, file, compareResponse);
  }

  return getRepositoryById(String(document.id));
}

export async function appendDocumentToRepository(repositoryId: string, file: File) {
  const documentId = parseDocumentId(repositoryId);

  if (!documentId) {
    return null;
  }

  const compareResponse = await safeCompareFileWithLastVersion(documentId, file);
  const createdVersion = await uploadFile<ApiDocumentVersionShort>(
    `/documents/${documentId}/versions/`,
    file,
  );

  saveVersionMetadata(documentId, createdVersion.id, file, compareResponse);

  return getRepositoryById(repositoryId);
}

export function buildComparisonData(repository: Repository): ComparisonData | null {
  if (repository.documents.length < 2) {
    return null;
  }

  const oldDocument = repository.documents[repository.documents.length - 2];
  const newDocument = repository.documents[repository.documents.length - 1];

  return {
    oldDocument: {
      name: oldDocument.name,
      date: oldDocument.uploadedAt ?? 'Дата недоступна',
    },
    newDocument: {
      name: newDocument.name,
      date: newDocument.uploadedAt ?? 'Дата недоступна',
    },
    changes: newDocument.changes,
  };
}
