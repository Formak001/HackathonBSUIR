import { defaultRepositories, mockChangeSets } from '../data/mockData';
import { ComparisonData, Repository, RepositoryDocument } from '../types';

const STORAGE_KEY = 'document-repositories';

function createId(prefix: string) {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return `${prefix}-${crypto.randomUUID()}`;
  }

  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function cloneRepositories(repositories: Repository[]) {
  return repositories.map((repository) => ({
    ...repository,
    documents: repository.documents.map((document) => ({ ...document })),
    changes: repository.changes.map((change) => ({
      ...change,
      legalReference: change.legalReference
        ? { ...change.legalReference }
        : undefined,
    })),
  }));
}

function sortRepositories(repositories: Repository[]) {
  return [...repositories].sort(
    (left, right) =>
      new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime(),
  );
}

function saveRepositories(repositories: Repository[]) {
  if (typeof window === 'undefined') {
    return;
  }

  window.localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(sortRepositories(repositories)),
  );
}

function createDocumentFromFile(file: File): RepositoryDocument {
  return {
    id: createId('doc'),
    name: file.name,
    uploadedAt: new Date().toISOString(),
    sizeKb: Math.max(1, Math.round(file.size / 1024)),
    mimeType: file.type || undefined,
  };
}

function buildDefaultSummary(fileCount: number) {
  if (fileCount > 1) {
    return 'История версий и сравнение последних редакций';
  }

  return 'Новый репозиторий для загрузки первой версии документа';
}

function getChangeTemplate(index: number) {
  const template = mockChangeSets[index % mockChangeSets.length] ?? [];

  return template.map((change) => ({
    ...change,
    legalReference: change.legalReference
      ? { ...change.legalReference }
      : undefined,
  }));
}

export function getRepositories() {
  if (typeof window === 'undefined') {
    return sortRepositories(cloneRepositories(defaultRepositories));
  }

  const stored = window.localStorage.getItem(STORAGE_KEY);

  if (!stored) {
    const seededRepositories = cloneRepositories(defaultRepositories);
    saveRepositories(seededRepositories);
    return sortRepositories(seededRepositories);
  }

  try {
    const parsedRepositories = JSON.parse(stored) as Repository[];
    return sortRepositories(parsedRepositories);
  } catch {
    const seededRepositories = cloneRepositories(defaultRepositories);
    saveRepositories(seededRepositories);
    return sortRepositories(seededRepositories);
  }
}

export function getRepositoryById(id: string) {
  return getRepositories().find((repository) => repository.id === id) ?? null;
}

export function createRepository(params: { name?: string; files: File[] }) {
  const repositories = getRepositories();
  const documents = params.files.map(createDocumentFromFile);
  const now = new Date().toISOString();
  const fallbackName =
    documents[0]?.name.replace(/\.[^.]+$/, '') || 'Новый репозиторий';

  const repository: Repository = {
    id: createId('repo'),
    name: params.name?.trim() || fallbackName,
    summary: buildDefaultSummary(documents.length),
    createdAt: now,
    updatedAt: documents[documents.length - 1]?.uploadedAt ?? now,
    documents,
    changes: getChangeTemplate(repositories.length),
  };

  saveRepositories([repository, ...repositories]);
  return repository;
}

export function appendDocumentToRepository(repositoryId: string, file: File) {
  const repositories = getRepositories();
  let updatedRepository: Repository | null = null;

  const nextRepositories = repositories.map((repository, repositoryIndex) => {
    if (repository.id !== repositoryId) {
      return repository;
    }

    const newDocument = createDocumentFromFile(file);
    updatedRepository = {
      ...repository,
      summary: 'История версий и сравнение последних редакций',
      updatedAt: newDocument.uploadedAt,
      documents: [...repository.documents, newDocument],
      changes:
        repository.changes.length > 0
          ? repository.changes
          : getChangeTemplate(repositoryIndex),
    };

    return updatedRepository;
  });

  if (updatedRepository) {
    saveRepositories(nextRepositories);
  }

  return updatedRepository;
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
      date: oldDocument.uploadedAt,
    },
    newDocument: {
      name: newDocument.name,
      date: newDocument.uploadedAt,
    },
    changes: repository.changes,
  };
}
