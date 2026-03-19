import { Change, ComparisonData, Repository, RepositoryDocument } from '../types';
import { ApiError } from './api';
import {
  ApiCompareResponse,
  ApiDocumentVersionRead,
  ApiDocumentVersionShort,
  ApiSemanticChange,
  compareFileWithLastVersion,
  createDocument,
  createDocumentVersion,
  getAllDocuments,
  getDocumentHistory,
} from './documents';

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

type ApiDocumentVersion = ApiDocumentVersionRead | ApiDocumentVersionShort;
type ApiRepositoryDocument = {
  id: number;
  owner_id?: number | null;
  name?: string | null;
  created_at?: string | null;
  versions?: ApiDocumentVersion[];
};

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
  uploadedAt?: string,
  filename?: string,
) {
  const versionKey = String(versionId);
  const documentMetadata = getDocumentMetadata(documentId);

  saveDocumentMetadata(documentId, {
    versions: {
      ...(documentMetadata.versions ?? {}),
      [versionKey]: {
        ...documentMetadata.versions?.[versionKey],
        name: filename?.trim() || file.name,
        uploadedAt: uploadedAt ?? new Date().toISOString(),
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
      : left.createdAt
        ? new Date(left.createdAt).getTime()
        : Number(left.documents[left.documents.length - 1]?.id ?? 0);
    const rightTimestamp = right.updatedAt
      ? new Date(right.updatedAt).getTime()
      : right.createdAt
        ? new Date(right.createdAt).getTime()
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

function estimateSizeKb(rawText?: string | null) {
  if (!rawText) {
    return null;
  }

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

function isDocumentVersionRead(
  version: ApiDocumentVersion,
): version is ApiDocumentVersionRead {
  return (
    'semantic_changes' in version ||
    'structural_changes' in version ||
    'raw_text' in version
  );
}

function getVersionCreatedAt(version: ApiDocumentVersion) {
  if (typeof version.created_at === 'string' && version.created_at.trim()) {
    return version.created_at;
  }

  return null;
}

function getVersionFilename(version: ApiDocumentVersion) {
  if (typeof version.filename === 'string' && version.filename.trim()) {
    return version.filename.trim();
  }

  return null;
}

function getVersionSortValue(version: ApiDocumentVersion) {
  const createdAt = getVersionCreatedAt(version);

  if (createdAt) {
    const timestamp = new Date(createdAt).getTime();

    if (Number.isFinite(timestamp)) {
      return timestamp;
    }
  }

  return version.id;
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

function normalizeBackendType(type: string) {
  return type
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function getRiskLevelFromBackendType(type: string): Change['riskLevel'] | null {
  const normalizedType = normalizeBackendType(type);

  if (!normalizedType) {
    return null;
  }

  if (['green', 'safe'].includes(normalizedType)) {
    return 'safe';
  }

  if (['yellow', 'warning', 'amber', 'orange'].includes(normalizedType)) {
    return 'warning';
  }

  if (['red', 'danger', 'critical'].includes(normalizedType)) {
    return 'danger';
  }

  return null;
}

function formatChangeType(type: string) {
  const normalizedType = normalizeBackendType(type);

  if (!normalizedType) {
    return '';
  }

  const mappedRiskLevel = getRiskLevelFromBackendType(normalizedType);

  if (mappedRiskLevel === 'safe') {
    return 'Безопасно';
  }

  if (mappedRiskLevel === 'warning') {
    return 'Проверить';
  }

  if (mappedRiskLevel === 'danger') {
    return 'Критично';
  }

  return normalizedType.charAt(0).toUpperCase() + normalizedType.slice(1);
}

function detectRiskLevel(change: ApiSemanticChange): Change['riskLevel'] {
  const riskLevelFromType = getRiskLevelFromBackendType(change.type);

  if (riskLevelFromType) {
    return riskLevelFromType;
  }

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
  version: ApiDocumentVersion,
  versionMetadata?: StoredVersionMetadata,
) {
  if (versionMetadata?.compareResponse) {
    return mapCompareResponseToChanges(versionMetadata.compareResponse);
  }

  if (!isDocumentVersionRead(version)) {
    return [];
  }

  const semanticChanges = extractSemanticChanges(version.semantic_changes);

  if (semanticChanges.length > 0) {
    return semanticChanges.map((change, index) => mapSemanticChangeToUi(change, index));
  }

  const structuralChanges = extractSemanticChanges(version.structural_changes);

  return structuralChanges.map((change, index) => mapSemanticChangeToUi(change, index));
}

function mapVersionToDocument(
  version: ApiDocumentVersion,
  index: number,
  versionMetadata?: StoredVersionMetadata,
): RepositoryDocument {
  return {
    id: String(version.id),
    name:
      getVersionFilename(version) ??
      versionMetadata?.name?.trim() ??
      buildFallbackVersionName(index),
    uploadedAt: versionMetadata?.uploadedAt ?? getVersionCreatedAt(version),
    sizeKb:
      versionMetadata?.sizeKb ??
      estimateSizeKb(isDocumentVersionRead(version) ? version.raw_text : null),
    mimeType: versionMetadata?.mimeType,
    changes: getVersionChanges(version, versionMetadata),
  };
}

function mapDocumentToRepository(document: ApiRepositoryDocument): Repository {
  const documentMetadata = getDocumentMetadata(document.id);
  const versions = [...(document.versions ?? [])].sort((left, right) => {
    const timestampDiff = getVersionSortValue(left) - getVersionSortValue(right);

    if (timestampDiff !== 0) {
      return timestampDiff;
    }

    return left.id - right.id;
  });
  const documents = versions.map((version, index) =>
    mapVersionToDocument(version, index, documentMetadata.versions?.[String(version.id)]),
  );
  const fallbackName = buildFallbackRepositoryName(document.id);

  return {
    id: String(document.id),
    name: documentMetadata.name?.trim() || document.name?.trim() || fallbackName,
    summary: buildSummary(documents.length),
    createdAt:
      documentMetadata.createdAt ?? document.created_at ?? documents[0]?.uploadedAt ?? null,
    updatedAt: documents[documents.length - 1]?.uploadedAt ?? null,
    documents,
  };
}

async function safeCompareFileWithLastVersion(documentId: number, file: File) {
  try {
    return await compareFileWithLastVersion(documentId, file);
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
  const documents = await getAllDocuments();

  return sortRepositories(documents.map(mapDocumentToRepository));
}

export async function getRepositoryById(id: string) {
  const documentId = parseDocumentId(id);

  if (!documentId) {
    return null;
  }

  try {
    const [documents, versions] = await Promise.all([
      getAllDocuments(),
      getDocumentHistory(documentId),
    ]);
    const document = documents.find((item) => item.id === documentId);

    if (!document && versions.length === 0) {
      return null;
    }

    return mapDocumentToRepository({
      id: documentId,
      owner_id: document?.owner_id ?? null,
      name: document?.name ?? buildFallbackRepositoryName(documentId),
      created_at: document?.created_at ?? null,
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
  const documentName = params.name?.trim() || fallbackName;
  const document = await createDocument({
    owner_id: null,
    name: documentName,
  });

  saveDocumentMetadata(document.id, {
    name: document.name?.trim() || documentName,
    createdAt: document.created_at ?? new Date().toISOString(),
  });

  for (let index = 0; index < params.files.length; index += 1) {
    const file = params.files[index];
    const compareResponse =
      index === 0
        ? null
        : await safeCompareFileWithLastVersion(document.id, file);
    const createdVersion = await createDocumentVersion(document.id, file);

    saveVersionMetadata(
      document.id,
      createdVersion.id,
      file,
      compareResponse,
      createdVersion.created_at,
      createdVersion.filename,
    );
  }

  return getRepositoryById(String(document.id));
}

export async function appendDocumentToRepository(repositoryId: string, file: File) {
  const documentId = parseDocumentId(repositoryId);

  if (!documentId) {
    return null;
  }

  const compareResponse = await safeCompareFileWithLastVersion(documentId, file);
  const createdVersion = await createDocumentVersion(documentId, file);

  saveVersionMetadata(
    documentId,
    createdVersion.id,
    file,
    compareResponse,
    createdVersion.created_at,
    createdVersion.filename,
  );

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
