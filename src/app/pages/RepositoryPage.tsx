import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import {
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  Clock,
  Download,
  FileText,
  GitBranch,
  GitCommitHorizontal,
  History,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import { DiffVisualization } from '../components/DiffVisualization';
import { FileUploader } from '../components/FileUploader';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '../components/ui/dialog';
import { ScrollArea } from '../components/ui/scroll-area';
import { Change, Repository, RepositoryDocument } from '../types';
import {
  appendDocumentToRepository,
  buildComparisonData,
  getRepositoryById,
} from '../utils/repositories';

const FILE_ACCEPT = {
  'application/pdf': ['.pdf'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
};

type VersionComparison = {
  id: string;
  fromDocument: RepositoryDocument;
  toDocument: RepositoryDocument;
  versionNumber: number;
  isCurrent: boolean;
  changes: Change[];
};

type VersionHistoryEntry = {
  id: string;
  versionNumber: number;
  document: RepositoryDocument;
  previousDocument: RepositoryDocument | null;
  isCurrent: boolean;
  isInitial: boolean;
  changes: Change[];
};

function formatDate(date: string) {
  return new Date(date).toLocaleString('ru-RU', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatVersionLabel(count: number) {
  if (count === 1) {
    return '1 версия';
  }

  if (count >= 2 && count <= 4) {
    return `${count} версии`;
  }

  return `${count} версий`;
}

function formatFileSize(sizeKb: number) {
  return `${sizeKb} KB`;
}

function truncateText(text: string, maxLength: number) {
  if (text.length <= maxLength) {
    return text;
  }

  return `${text.slice(0, maxLength - 1).trimEnd()}...`;
}

function getChangeMetrics(changes: Change[]) {
  return {
    total: changes.length,
    safe: changes.filter((change) => change.riskLevel === 'safe').length,
    warning: changes.filter((change) => change.riskLevel === 'warning').length,
    danger: changes.filter((change) => change.riskLevel === 'danger').length,
  };
}

function buildHistoricalChanges(changes: Change[], pairIndex: number, totalPairs: number) {
  if (changes.length === 0 || pairIndex >= totalPairs - 1) {
    return changes;
  }

  const rotation = pairIndex % changes.length;
  const rotatedChanges = [...changes.slice(rotation), ...changes.slice(0, rotation)];
  const targetLength = Math.max(2, changes.length - (totalPairs - pairIndex - 1));

  return rotatedChanges.slice(0, Math.min(targetLength, rotatedChanges.length));
}

function buildVersionComparisons(repository: Repository) {
  if (repository.documents.length < 2) {
    return [];
  }

  const totalPairs = repository.documents.length - 1;

  return repository.documents.slice(1).map((document, index): VersionComparison => {
    const pairIndex = index;
    const isCurrent = pairIndex === totalPairs - 1;

    return {
      id: `${repository.id}-${document.id}`,
      fromDocument: repository.documents[pairIndex],
      toDocument: document,
      versionNumber: pairIndex + 2,
      isCurrent,
      changes: isCurrent
        ? repository.changes
        : buildHistoricalChanges(repository.changes, pairIndex, totalPairs),
    };
  });
}

function buildVersionHistoryEntries(
  repository: Repository,
  versionComparisons: VersionComparison[],
) {
  const comparisonByDocumentId = new Map(
    versionComparisons.map((comparison) => [comparison.toDocument.id, comparison]),
  );

  return repository.documents.map((document, index): VersionHistoryEntry => {
    const comparison = comparisonByDocumentId.get(document.id);

    return {
      id: `${repository.id}-version-${document.id}`,
      versionNumber: index + 1,
      document,
      previousDocument: index > 0 ? repository.documents[index - 1] : null,
      isCurrent: index === repository.documents.length - 1,
      isInitial: index === 0,
      changes: comparison?.changes ?? [],
    };
  });
}

function getVersionPreviewDescription(changes: Change[], fallback: string) {
  const firstChange = changes[0];

  if (!firstChange) {
    return fallback;
  }

  const sentence = firstChange.description.split('.')[0]?.trim() ?? '';
  const fragment = sentence.split(':')[0]?.trim() ?? '';
  const shortDescription = fragment || sentence || fallback;

  return truncateText(shortDescription, 44);
}

function buildVersionHistoryPreview(
  repository: Repository,
  versionComparisons: VersionComparison[],
) {
  const comparisonByDocumentId = new Map(
    versionComparisons.map((comparison) => [comparison.toDocument.id, comparison]),
  );

  return repository.documents
    .map((document, index) => {
      const comparison = comparisonByDocumentId.get(document.id);

      return {
        id: document.id,
        versionLabel: `v${index + 1}`,
        description: comparison
          ? getVersionPreviewDescription(comparison.changes, 'Обновление документа')
          : 'Базовая версия',
        isCurrent: index === repository.documents.length - 1,
      };
    })
    .slice(-3)
    .reverse();
}

function StatPill({
  label,
  value,
  tone = 'neutral',
  compact = false,
}: {
  label: string;
  value: number;
  tone?: 'neutral' | 'warning' | 'danger' | 'success';
  compact?: boolean;
}) {
  const toneClasses =
    tone === 'danger'
      ? 'border-red-200 bg-red-50 text-red-700'
      : tone === 'warning'
      ? 'border-amber-200 bg-amber-50 text-amber-700'
      : tone === 'success'
      ? 'border-green-200 bg-green-50 text-green-700'
      : 'border-slate-200 bg-slate-50 text-slate-700';

  return (
    <div
      className={`${compact ? 'rounded-lg px-2.5 py-1.5' : 'rounded-xl px-3 py-2'} border ${toneClasses}`}
    >
      <p
        className={`uppercase opacity-75 ${
          compact ? 'text-[10px] tracking-[0.12em]' : 'text-[11px] tracking-[0.14em]'
        }`}
      >
        {label}
      </p>
      <p className={`${compact ? 'mt-0.5 text-base' : 'mt-1 text-lg'} font-semibold`}>{value}</p>
    </div>
  );
}

function VersionMetaCard({
  label,
  document,
}: {
  label: string;
  document: RepositoryDocument;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
      <p className="text-sm font-medium text-slate-700">{label}</p>
      <p className="mt-2 text-sm font-medium text-slate-900">{document.name}</p>
      <div className="mt-3 space-y-1 text-sm text-slate-500">
        <p>{formatDate(document.uploadedAt)}</p>
        <p>{formatFileSize(document.sizeKb)}</p>
      </div>
    </div>
  );
}

function VersionFlowConnector() {
  return (
    <div aria-hidden="true" className="hidden xl:flex xl:items-center xl:justify-center">
      <div className="relative h-px w-16 bg-gradient-to-r from-slate-200 via-slate-400 to-slate-200">
        <div className="absolute left-1/2 top-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-sm">
          <ArrowRight className="h-4 w-4" />
        </div>
      </div>
    </div>
  );
}

function VersionComparisonConnector() {
  return (
    <div aria-hidden="true" className="flex items-center justify-center py-1 md:py-0">
      <div className="relative h-12 w-px bg-gradient-to-b from-slate-200 via-slate-400 to-slate-200 md:h-px md:w-16 md:bg-gradient-to-r">
        <div className="absolute left-1/2 top-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-sm">
          <ArrowRight className="h-4 w-4 rotate-90 md:rotate-0" />
        </div>
      </div>
    </div>
  );
}

function VersionTimelineConnector() {
  return (
    <div aria-hidden="true" className="flex justify-center py-1">
      <div className="relative flex h-8 w-6 items-center justify-center">
        <div className="h-full w-px bg-gradient-to-b from-slate-200 via-slate-400 to-slate-200" />
        <div className="absolute flex h-6 w-6 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-sm">
          <ArrowRight className="h-3.5 w-3.5 -rotate-90" />
        </div>
      </div>
    </div>
  );
}

export function RepositoryPage() {
  const { id } = useParams();
  const [repository, setRepository] = useState<Repository | null>(null);
  const [nextFile, setNextFile] = useState<File | null>(null);
  const [selectedVersionId, setSelectedVersionId] = useState<string | null>(null);

  useEffect(() => {
    if (!id) {
      setRepository(null);
      return;
    }

    setRepository(getRepositoryById(id));
  }, [id]);

  const comparisonData = repository ? buildComparisonData(repository) : null;
  const versionComparisons = useMemo(
    () => (repository ? buildVersionComparisons(repository) : []),
    [repository],
  );
  const versionHistoryEntries = useMemo(
    () => (repository ? buildVersionHistoryEntries(repository, versionComparisons) : []),
    [repository, versionComparisons],
  );
  const versionHistoryTimeline = useMemo(
    () => [...versionHistoryEntries].reverse(),
    [versionHistoryEntries],
  );
  const versionHistoryPreview = useMemo(
    () => (repository ? buildVersionHistoryPreview(repository, versionComparisons) : []),
    [repository, versionComparisons],
  );
  const currentComparison = versionComparisons[versionComparisons.length - 1] ?? null;
  const currentMetrics = currentComparison ? getChangeMetrics(currentComparison.changes) : null;
  const latestDocument = repository?.documents[repository.documents.length - 1] ?? null;

  useEffect(() => {
    if (versionHistoryTimeline.length === 0) {
      setSelectedVersionId(null);
      return;
    }

    setSelectedVersionId((currentId) => {
      if (currentId && versionHistoryTimeline.some((version) => version.id === currentId)) {
        return currentId;
      }

      return versionHistoryTimeline[0].id;
    });
  }, [versionHistoryTimeline]);

  const selectedVersion =
    versionHistoryTimeline.find((version) => version.id === selectedVersionId) ??
    versionHistoryTimeline[0] ??
    null;
  const selectedVersionMetrics =
    selectedVersion && !selectedVersion.isInitial
      ? getChangeMetrics(selectedVersion.changes)
      : null;

  const handleAddDocument = () => {
    if (!id || !nextFile) {
      toast.error('Выберите файл для загрузки');
      return;
    }

    const updatedRepository = appendDocumentToRepository(id, nextFile);

    if (!updatedRepository) {
      toast.error('Репозиторий не найден');
      return;
    }

    setRepository(updatedRepository);
    setNextFile(null);
    toast.success('Новая версия добавлена');
  };

  const handleExport = async () => {
    if (!comparisonData) {
      toast.error('Для экспорта нужна минимум одна пара версий');
      return;
    }

    try {
      const { exportToDocx } = await import('../utils/export');
      await exportToDocx(comparisonData);
      toast.success('Отчет успешно экспортирован');
    } catch {
      toast.error('Ошибка при экспорте отчета');
    }
  };

  if (!repository || !latestDocument) {
    return (
      <Card className="border-slate-200 shadow-sm">
        <CardContent className="p-8 text-center">
          <h1 className="text-xl font-semibold text-slate-900">Репозиторий не найден</h1>
          <p className="mt-2 text-sm text-slate-600">
            Возможно, он был удален или еще не создан в этом браузере.
          </p>
          <Button asChild className="mt-4">
            <Link to="/">Вернуться к списку</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm text-slate-500 transition-colors hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Все репозитории
        </Link>

        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-3">
            <h1 className="text-3xl font-semibold text-slate-900">{repository.name}</h1>

            <div className="flex flex-wrap gap-4 text-sm text-slate-500">
              <div>{formatVersionLabel(repository.documents.length)}</div>
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4" />
                <span>Обновлен {formatDate(repository.updatedAt)}</span>
              </div>
              <div className="flex items-center gap-2">
                <GitBranch className="h-4 w-4" />
                <span>{latestDocument.name}</span>
              </div>
            </div>
          </div>

          {comparisonData && (
            <Button onClick={handleExport} variant="outline" className="gap-2 border-slate-200">
              <Download className="h-4 w-4" />
              Выгрузить отчет
            </Button>
          )}
        </div>
      </div>

      <Card className="overflow-hidden border-slate-200 shadow-sm">
        <CardHeader className="pb-4">
          <CardTitle>Лента версий</CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="mx-auto grid max-w-6xl gap-4 md:gap-6 xl:grid-cols-[minmax(0,1fr)_4.5rem_minmax(0,1fr)_4.5rem_minmax(0,1fr)] xl:items-stretch xl:gap-0">
            <Dialog>
              <DialogTrigger asChild>
                <button
                  type="button"
                  className="mx-auto flex h-full w-full flex-col rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition-colors hover:border-slate-300 md:max-w-[22rem] xl:max-w-none"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="text-lg font-semibold text-slate-900">История версий</h2>
                    </div>
                    <div className="rounded-xl bg-slate-100 p-2.5 text-slate-600">
                      <History className="h-4 w-4" />
                    </div>
                  </div>

                  <div className="mt-4 space-y-2">
                    {versionHistoryPreview.map((version) => (
                      <div
                        key={version.id}
                        className="grid grid-cols-[auto_minmax(0,1fr)_0.5rem] items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2.5"
                      >
                        <span className="text-sm font-semibold text-slate-900">
                          {version.versionLabel}
                        </span>
                        <p className="min-w-0 truncate text-sm text-slate-600">
                          {version.description}
                        </p>
                        <span
                          aria-hidden="true"
                          className={`justify-self-end h-2 w-2 rounded-full ${
                            version.isCurrent ? 'bg-emerald-500' : 'bg-slate-300'
                          }`}
                        />
                      </div>
                    ))}
                  </div>

                  <div className="mt-auto pt-4">
                    <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
                      Открыть историю
                      <ChevronRight className="h-4 w-4" />
                    </div>
                  </div>
                </button>
              </DialogTrigger>

              <DialogContent className="max-h-[85vh] gap-0 overflow-hidden border-slate-200 p-0 sm:max-w-5xl">
                <DialogHeader className="border-b border-slate-200 px-6 py-5">
                  <DialogTitle>История версий</DialogTitle>
                </DialogHeader>

                <div className="grid min-h-0 gap-0 lg:grid-cols-[280px_minmax(0,1fr)]">
                  <div className="border-b border-slate-200 bg-slate-50/80 p-4 lg:border-r lg:border-b-0">
                    {versionHistoryTimeline.length > 0 ? (
                      <div className="space-y-2">
                        {versionHistoryTimeline.map((version, index) => (
                          <div key={version.id}>
                            <button
                              type="button"
                              onClick={() => setSelectedVersionId(version.id)}
                              className={`w-full rounded-2xl border p-4 text-left transition ${
                                selectedVersion?.id === version.id
                                  ? 'border-slate-900 bg-white shadow-sm'
                                  : 'border-transparent bg-white/70 hover:border-slate-200 hover:bg-white'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-3">
                                <div className="flex items-center gap-2">
                                  <GitCommitHorizontal className="h-4 w-4 text-slate-500" />
                                  <span className="text-sm font-medium text-slate-900">
                                    v{version.versionNumber}
                                  </span>
                                </div>
                                {version.isCurrent && (
                                  <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700">
                                    Текущая
                                  </span>
                                )}
                              </div>
                              <p className="mt-2 text-sm text-slate-600">
                                {version.isInitial
                                  ? 'Инициализация репозитория'
                                  : `Сравнение с v${version.versionNumber - 1}`}
                              </p>
                              <p className="mt-2 text-sm text-slate-600">{version.document.name}</p>
                              <p className="mt-1 text-xs text-slate-500">
                                {formatDate(version.document.uploadedAt)}
                              </p>
                            </button>

                            {index < versionHistoryTimeline.length - 1 && <VersionTimelineConnector />}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-4 text-sm text-slate-600">
                        История версий пока недоступна.
                      </div>
                    )}
                  </div>

                  <div className="min-h-0">
                    <ScrollArea className="h-[calc(85vh-5rem)]">
                      <div className="space-y-6 p-6">
                        {selectedVersion ? (
                          selectedVersion.isInitial ? (
                            <>
                              <div className="flex flex-wrap items-start justify-between gap-3">
                                <div>
                                  <h3 className="text-xl font-semibold text-slate-900">
                                    v{selectedVersion.versionNumber}
                                  </h3>
                                  <p className="mt-1 text-sm text-slate-500">
                                    Инициализация репозитория
                                  </p>
                                </div>
                                <div className="rounded-full bg-slate-100 px-3 py-1 text-sm font-medium text-slate-700">
                                  Базовая версия
                                </div>
                              </div>

                              <VersionMetaCard
                                label="Первая версия"
                                document={selectedVersion.document}
                              />

                              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
                                <h4 className="text-base font-semibold text-slate-900">
                                  Что произошло
                                </h4>
                                <p className="mt-2 text-sm leading-6 text-slate-600">
                                  Загружена первая версия документа. Она служит базой для всех
                                  следующих сравнений и изменений.
                                </p>
                              </div>
                            </>
                          ) : (
                            <>
                              <div className="flex flex-wrap items-start justify-between gap-3">
                                <div>
                                  <h3 className="text-xl font-semibold text-slate-900">
                                    v{selectedVersion.versionNumber}
                                  </h3>
                                  <p className="mt-1 text-sm text-slate-500">
                                    Сравнение с v{selectedVersion.versionNumber - 1}
                                  </p>
                                </div>
                                <div className="text-sm font-medium text-slate-700">
                                  {selectedVersionMetrics?.total ?? 0} изменений
                                </div>
                              </div>

                              {selectedVersion.previousDocument && (
                                <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_4.5rem_minmax(0,1fr)] md:items-stretch">
                                  <VersionMetaCard
                                    label={`v${selectedVersion.versionNumber - 1} • Предыдущая версия`}
                                    document={selectedVersion.previousDocument}
                                  />
                                  <VersionComparisonConnector />
                                  <VersionMetaCard
                                    label={`v${selectedVersion.versionNumber} • Новая версия`}
                                    document={selectedVersion.document}
                                  />
                                </div>
                              )}

                              {selectedVersionMetrics && (
                                <div className="grid gap-3 sm:grid-cols-4">
                                  <StatPill label="Всего" value={selectedVersionMetrics.total} />
                                  <StatPill
                                    label="Безопасно"
                                    value={selectedVersionMetrics.safe}
                                    tone="success"
                                  />
                                  <StatPill
                                    label="Проверить"
                                    value={selectedVersionMetrics.warning}
                                    tone="warning"
                                  />
                                  <StatPill
                                    label="Критично"
                                    value={selectedVersionMetrics.danger}
                                    tone="danger"
                                  />
                                </div>
                              )}

                              <div className="space-y-3">
                                <h4 className="text-base font-semibold text-slate-900">
                                  Изменения относительно v{selectedVersion.versionNumber - 1}
                                </h4>
                                <DiffVisualization changes={selectedVersion.changes} />
                              </div>
                            </>
                          )
                        ) : (
                          <div className="rounded-2xl border border-dashed border-slate-200 p-6 text-sm text-slate-600">
                            Выберите версию слева, чтобы увидеть детали.
                          </div>
                        )}
                      </div>
                    </ScrollArea>
                  </div>
                </div>
              </DialogContent>
            </Dialog>

            <VersionFlowConnector />

            <Dialog>
              <DialogTrigger asChild>
                <button
                  type="button"
                  className="mx-auto flex h-full w-full flex-col rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition-colors hover:border-slate-300 md:max-w-[22rem] xl:max-w-none"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="line-clamp-2 text-lg font-semibold leading-6 text-slate-900">
                        {latestDocument.name}
                      </h2>
                    </div>
                    <div className="rounded-xl bg-blue-50 p-2.5 text-blue-700">
                      <FileText className="h-4 w-4" />
                    </div>
                  </div>

                  <p className="mt-2 text-xs text-slate-500">
                    Загружен {formatDate(latestDocument.uploadedAt)}
                  </p>

                  {currentMetrics ? (
                    <div className="mt-4 grid gap-2 sm:grid-cols-3">
                      <StatPill label="Всего" value={currentMetrics.total} compact />
                      <StatPill
                        label="Проверить"
                        value={currentMetrics.warning}
                        tone="warning"
                        compact
                      />
                      <StatPill
                        label="Критично"
                        value={currentMetrics.danger}
                        tone="danger"
                        compact
                      />
                    </div>
                  ) : (
                    <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-3 py-4 text-sm text-slate-600">
                      Пока нет заметок: сравнение появится после второй версии.
                    </div>
                  )}

                  <div className="mt-auto pt-4">
                    <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
                      Открыть детали
                      <ChevronRight className="h-4 w-4" />
                    </div>
                  </div>
                </button>
              </DialogTrigger>

              <DialogContent className="max-h-[85vh] gap-0 overflow-hidden border-slate-200 p-0 sm:max-w-4xl">
                <DialogHeader className="border-b border-slate-200 px-6 py-5">
                  <DialogTitle>Текущая версия</DialogTitle>
                </DialogHeader>

                <ScrollArea className="h-[calc(85vh-5rem)]">
                  <div className="space-y-6 p-6">
                    <VersionMetaCard label="Текущий файл" document={latestDocument} />

                    {currentComparison && currentMetrics ? (
                      <>
                        <div className="grid gap-3 sm:grid-cols-4">
                          <StatPill label="Всего" value={currentMetrics.total} />
                          <StatPill
                            label="Безопасно"
                            value={currentMetrics.safe}
                            tone="success"
                          />
                          <StatPill
                            label="Проверить"
                            value={currentMetrics.warning}
                            tone="warning"
                          />
                          <StatPill
                            label="Критично"
                            value={currentMetrics.danger}
                            tone="danger"
                          />
                        </div>

                        <div className="space-y-3">
                          <h3 className="text-base font-semibold text-slate-900">
                            Изменения с прошлого раза
                          </h3>
                          <DiffVisualization changes={currentComparison.changes} />
                        </div>
                      </>
                    ) : (
                      <div className="rounded-2xl border border-dashed border-slate-200 p-6 text-sm text-slate-600">
                        Сравнение еще не собрано. Добавьте предыдущую или новую версию документа.
                      </div>
                    )}
                  </div>
                </ScrollArea>
              </DialogContent>
            </Dialog>

            <VersionFlowConnector />

            <div className="mx-auto flex h-full w-full flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:max-w-[22rem] xl:max-w-none">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">Добавить версию</h2>
                </div>
                <div className="rounded-xl bg-slate-100 p-2.5 text-slate-700">
                  <Upload className="h-4 w-4" />
                </div>
              </div>

              <div className="mt-4">
                <FileUploader
                  file={nextFile}
                  onFileSelect={setNextFile}
                  accept={FILE_ACCEPT}
                  compact
                />
              </div>

              <Button
                onClick={handleAddDocument}
                disabled={!nextFile}
                size="sm"
                className="mt-4 w-full gap-2"
              >
                <Upload className="h-4 w-4" />
                Добавить файл
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
