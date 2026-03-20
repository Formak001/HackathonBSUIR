import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { FileUploader } from '../components/FileUploader';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { ScrollArea } from '../components/ui/scroll-area';
import { Separator } from '../components/ui/separator';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '../components/ui/dialog';
import {
  ArrowUpRight,
  Clock,
  FileSearch,
  FolderPlus,
  LoaderCircle,
  Plus,
  Sparkles,
} from 'lucide-react';
import { Repository } from '../types';
import { createRepository, getRepositories } from '../utils/repositories';
import {
  ApiDocReportResponse,
  createDocReport,
  extractDocumentText,
} from '../utils/documents';
import { toast } from 'sonner';

const FILE_ACCEPT = {
  'application/pdf': ['.pdf'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
};

const REPORT_FILE_ACCEPT = {
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
  'text/plain': ['.txt'],
  'text/markdown': ['.md'],
  'application/json': ['.json'],
  'text/csv': ['.csv'],
  'application/xml': ['.xml'],
  'text/html': ['.html'],
};

function formatVersionLabel(count: number) {
  if (count === 1) {
    return '1 версия';
  }

  if (count >= 2 && count <= 4) {
    return `${count} версии`;
  }

  return `${count} версий`;
}

function formatDate(date: string) {
  return new Date(date).toLocaleDateString('ru-RU', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatDateTime(date: string) {
  return new Date(date).toLocaleString('ru-RU', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatRepositoryDate(date: string | null) {
  if (!date) {
    return 'Дата недоступна';
  }

  return formatDate(date);
}

function formatReportTypeLabel(type: string) {
  const normalizedType = type.trim().replace(/[_-]+/g, ' ');

  if (!normalizedType) {
    return 'Комментарий';
  }

  return normalizedType.charAt(0).toUpperCase() + normalizedType.slice(1);
}

const REPORT_DANGER_TYPES = new Set([
  'red',
  'danger',
  'critical',
  'error',
  'risk',
  'violation',
  'красный',
  'критично',
  'критический',
  'ошибка',
  'риск',
  'нарушение',
]);

const REPORT_WARNING_TYPES = new Set([
  'yellow',
  'warning',
  'attention',
  'notice',
  'warn',
  'замечание',
  'внимание',
  'спорно',
  'сомнительно',
  'требует проверки',
  'проверить',
  'желтый',
]);

const REPORT_SAFE_TYPES = new Set([
  'green',
  'safe',
  'success',
  'ok',
  'нормально',
  'корректно',
  'безопасно',
  'зеленый',
]);

function normalizeReportType(type: string) {
  return type.trim().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').toLowerCase();
}

function getReportSeverity(type: string) {
  const normalizedType = normalizeReportType(type);

  if (REPORT_DANGER_TYPES.has(normalizedType)) {
    return 'danger' as const;
  }

  if (REPORT_WARNING_TYPES.has(normalizedType)) {
    return 'warning' as const;
  }

  if (REPORT_SAFE_TYPES.has(normalizedType)) {
    return 'safe' as const;
  }

  return 'neutral' as const;
}

function getReportTypeClassName(type: string) {
  const severity = getReportSeverity(type);

  if (severity === 'danger') {
    return 'bg-red-100 text-red-800 hover:bg-red-100';
  }

  if (severity === 'warning') {
    return 'bg-yellow-100 text-yellow-800 hover:bg-yellow-100';
  }

  if (severity === 'safe') {
    return 'bg-green-100 text-green-800 hover:bg-green-100';
  }

  return 'bg-slate-100 text-slate-700 hover:bg-slate-100';
}

function getReportCardClassName(type: string) {
  const severity = getReportSeverity(type);

  if (severity === 'danger') {
    return 'border-red-200 bg-red-50/30';
  }

  if (severity === 'warning') {
    return 'border-yellow-200 bg-yellow-50/30';
  }

  if (severity === 'safe') {
    return 'border-green-200 bg-green-50/30';
  }

  return 'border-slate-200';
}

function getErrorMessage(error: unknown, fallbackMessage: string) {
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }

  return fallbackMessage;
}

export function HomePage() {
  const navigate = useNavigate();
  const [repositories, setRepositories] = useState<Repository[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [repositoryName, setRepositoryName] = useState('');
  const [firstFile, setFirstFile] = useState<File | null>(null);
  const [secondFile, setSecondFile] = useState<File | null>(null);
  const [reportFile, setReportFile] = useState<File | null>(null);
  const [reportResult, setReportResult] = useState<ApiDocReportResponse | null>(null);
  const [reportFileName, setReportFileName] = useState<string | null>(null);
  const [reportGeneratedAt, setReportGeneratedAt] = useState<string | null>(null);
  const [isGeneratingReport, setIsGeneratingReport] = useState(false);
  const [isReportDialogOpen, setIsReportDialogOpen] = useState(false);

  useEffect(() => {
    let isActive = true;

    const loadRepositories = async () => {
      setIsLoading(true);

      try {
        const nextRepositories = await getRepositories();

        if (isActive) {
          setRepositories(nextRepositories);
        }
      } catch (error) {
        if (isActive) {
          setRepositories([]);
        }

        toast.error(getErrorMessage(error, 'Не удалось загрузить репозитории'));
      } finally {
        if (isActive) {
          setIsLoading(false);
        }
      }
    };

    void loadRepositories();

    return () => {
      isActive = false;
    };
  }, []);

  const resetForm = () => {
    setRepositoryName('');
    setFirstFile(null);
    setSecondFile(null);
  };

  const handleDialogChange = (open: boolean) => {
    setIsCreateOpen(open);

    if (!open) {
      resetForm();
    }
  };

  const handleCreateRepository = async () => {
    const files = [firstFile, secondFile].filter((file): file is File => file !== null);

    if (files.length === 0) {
      toast.error('Добавьте хотя бы один документ');
      return;
    }

    setIsCreating(true);

    try {
      const repository = await createRepository({
        name: repositoryName,
        files,
      });

      if (!repository) {
        throw new Error('Не удалось создать репозиторий');
      }

      setIsCreateOpen(false);
      resetForm();
      toast.success('Репозиторий создан');
      navigate(`/repositories/${repository.id}`);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Не удалось создать репозиторий'));
    } finally {
      setIsCreating(false);
    }
  };

  const handleReportFileSelect = (file: File | null) => {
    setReportFile(file);
    setReportResult(null);
    setReportFileName(null);
    setReportGeneratedAt(null);
    setIsReportDialogOpen(false);
  };

  const handleGenerateReport = async () => {
    if (!reportFile) {
      toast.error('Выберите документ для проверки');
      return;
    }

    setIsGeneratingReport(true);

    try {
      const documentText = await extractDocumentText(reportFile);
      const nextReport = await createDocReport(documentText);

      setReportResult(nextReport);
      setReportFileName(reportFile.name);
      setReportGeneratedAt(new Date().toISOString());
      setIsReportDialogOpen(true);
      toast.success('Отчет по документу готов');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Не удалось проверить документ'));
    } finally {
      setIsGeneratingReport(false);
    }
  };

  const repositoryCards = repositories.map((repository) => {
    const latestDocument = repository.documents[repository.documents.length - 1];

    return (
      <Link
        key={repository.id}
        to={`/repositories/${repository.id}`}
        className="group h-full"
      >
        <Card className="h-full border-slate-200 shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/25 hover:shadow-md">
          <CardHeader>
            <div className="flex items-start justify-between gap-3">
              <CardTitle className="text-lg text-slate-900">{repository.name}</CardTitle>
              <span className="shrink-0 text-sm font-medium text-slate-500">
                {formatVersionLabel(repository.documents.length)}
              </span>
            </div>
          </CardHeader>

          <CardContent className="flex flex-1 flex-col gap-4">
            <div className="rounded-xl bg-accent/35 p-4 text-sm font-medium text-slate-900">
              <p className="truncate">{latestDocument?.name ?? 'Версии пока нет'}</p>
            </div>

            <div className="mt-auto flex items-center justify-between text-sm text-slate-500">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4" />
                <span>{formatRepositoryDate(repository.updatedAt)}</span>
              </div>
              <div className="flex items-center gap-2 text-slate-700 transition-colors group-hover:text-primary-foreground">
                <span>Открыть</span>
                <ArrowUpRight className="w-4 h-4" />
              </div>
            </div>
          </CardContent>
        </Card>
      </Link>
    );
  });

  const uniqueReportTypes = reportResult
    ? new Set(
        reportResult.details
          .map((detail) => normalizeReportType(detail.type))
          .filter(Boolean),
      ).size
    : 0;

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-3xl font-semibold text-slate-900">Проанализировать документ</h2>
      </div>

      <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center">
        <FileUploader
          file={reportFile}
          onFileSelect={handleReportFileSelect}
          accept={REPORT_FILE_ACCEPT}
          compact
        />

        <Button
          onClick={() => void handleGenerateReport()}
          disabled={!reportFile || isGeneratingReport}
          className="h-10"
        >
          {isGeneratingReport ? (
            <>
              <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />
              Загружаем...
            </>
          ) : (
            <>
              <Sparkles className="mr-2 h-4 w-4" />
              Загрузить
            </>
          )}
        </Button>

        <Button
          variant="outline"
          onClick={() => setIsReportDialogOpen(true)}
          disabled={!reportResult}
          className="h-10 border-slate-300"
        >
          <FileSearch className="mr-2 h-4 w-4" />
          Открыть отчет
        </Button>
      </div>

      <div>
        <h2 className="text-3xl font-semibold text-slate-900">Ваши документы</h2>
      </div>

      <Dialog open={isReportDialogOpen} onOpenChange={setIsReportDialogOpen}>
        <DialogContent className="max-h-[88vh] gap-0 overflow-hidden border-slate-200 p-0 sm:max-w-5xl">
          <div className="border-b border-slate-200 bg-white px-6 py-5">
            <DialogHeader className="space-y-3 text-left">
              <div className="flex flex-wrap items-center gap-2">
                <Badge className="bg-primary text-primary-foreground">Отчет по документу</Badge>
                {reportGeneratedAt ? (
                  <Badge variant="outline" className="border-slate-300 text-slate-600">
                    {formatDateTime(reportGeneratedAt)}
                  </Badge>
                ) : null}
                {reportResult ? (
                  <Badge variant="outline" className="border-slate-300 text-slate-600">
                    {reportResult.details.length} пунктов
                  </Badge>
                ) : null}
              </div>

              <div className="space-y-2 pr-8">
                <DialogTitle className="text-xl text-slate-900">
                  {reportFileName ?? 'Проверенный документ'}
                </DialogTitle>
                <p className="text-sm leading-6 text-slate-600">
                  {reportResult?.comment ?? 'Отчет появится после проверки документа.'}
                </p>
              </div>
            </DialogHeader>
          </div>

          {reportResult ? (
            <div className="grid min-h-0 gap-0 lg:grid-cols-[280px_minmax(0,1fr)]">
              <div className="border-b border-slate-200 bg-slate-50/80 p-6 lg:border-r lg:border-b-0">
                <div className="space-y-5">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-[0.12em] text-slate-500">
                      Файл
                    </p>
                    <p className="mt-2 break-words text-sm font-medium text-slate-900">
                      {reportFileName ?? 'Не выбран'}
                    </p>
                  </div>

                  <Separator className="bg-slate-200" />

                  <div>
                    <p className="text-xs font-medium uppercase tracking-[0.12em] text-slate-500">
                      Всего пунктов
                    </p>
                    <p className="mt-2 text-3xl font-semibold text-slate-900">
                      {reportResult.details.length}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs font-medium uppercase tracking-[0.12em] text-slate-500">
                      Уникальных типов
                    </p>
                    <p className="mt-2 text-3xl font-semibold text-slate-900">
                      {uniqueReportTypes}
                    </p>
                  </div>
                </div>
              </div>

              <ScrollArea className="h-[calc(88vh-176px)]">
                <div className="space-y-4 p-6">
                  {reportResult.details.length > 0 ? (
                    reportResult.details.map((detail, index) => (
                      <Card
                        key={`${detail.part}-${detail.type}-${index}`}
                        className={`gap-4 shadow-sm ${getReportCardClassName(detail.type)}`}
                      >
                        <CardHeader className="gap-3">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="space-y-1">
                              <p className="text-xs font-medium uppercase tracking-[0.12em] text-slate-500">
                                Часть документа
                              </p>
                              <CardTitle className="text-lg text-slate-900">
                                {detail.part.trim() || `Пункт ${index + 1}`}
                              </CardTitle>
                            </div>

                            <Badge className={getReportTypeClassName(detail.type)}>
                              {formatReportTypeLabel(detail.type)}
                            </Badge>
                          </div>
                        </CardHeader>

                        <CardContent>
                          <p className="text-sm leading-6 whitespace-pre-wrap text-slate-700">
                            {detail.comment.trim() || 'Комментарий отсутствует'}
                          </p>
                        </CardContent>
                      </Card>
                    ))
                  ) : (
                    <Card className="border-slate-200 shadow-sm">
                      <CardContent className="pt-6 text-sm leading-6 text-slate-600">
                        Сервис вернул общий комментарий без детализации по пунктам.
                      </CardContent>
                    </Card>
                  )}
                </div>
              </ScrollArea>
            </div>
          ) : (
            <div className="p-6 text-sm text-slate-600">
              Сначала запустите проверку документа, затем здесь появится отчет.
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={isCreateOpen} onOpenChange={handleDialogChange}>
        <div className="grid items-stretch gap-4 md:auto-rows-fr md:grid-cols-2 xl:grid-cols-3">
          <DialogTrigger asChild>
            <button
              type="button"
              disabled={isCreating}
              className="flex h-full min-h-[280px] flex-col justify-between rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-left shadow-sm transition-colors hover:border-primary/30 hover:bg-accent/20"
            >
              <div className="space-y-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/15 text-primary-foreground">
                  <Plus className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-semibold text-slate-900">Добавить новый</h3>
              </div>

              <div className="mt-auto flex items-center justify-between text-sm font-medium text-slate-900">
                <span>Создать репозиторий</span>
                <FolderPlus className="w-4 h-4" />
              </div>
            </button>
          </DialogTrigger>

          {isLoading && (
            <Card className="border-slate-200 shadow-sm md:col-span-1 xl:col-span-1">
              <CardContent className="flex min-h-[280px] items-center justify-center p-6 text-center text-sm text-slate-600">
                Загрузка репозиториев...
              </CardContent>
            </Card>
          )}

          {repositoryCards}

          {!isLoading && repositories.length === 0 && (
            <Card className="border-slate-200 shadow-sm md:col-span-1 xl:col-span-2">
              <CardContent className="flex min-h-[280px] items-center justify-center p-6 text-center text-sm text-slate-600">
                Репозитории пока не найдены. Создайте первый и загрузите документы.
              </CardContent>
            </Card>
          )}
        </div>

        <DialogContent className="max-w-2xl border-slate-200">
          <DialogHeader>
            <DialogTitle>Новый репозиторий</DialogTitle>
          </DialogHeader>

          <div className="space-y-5">
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700">Название репозитория</label>
              <Input
                value={repositoryName}
                onChange={(event) => setRepositoryName(event.target.value)}
                placeholder="Например: Положение о премировании"
              />
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Документ 1</label>
                <FileUploader
                  file={firstFile}
                  onFileSelect={setFirstFile}
                  accept={FILE_ACCEPT}
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">
                  Документ 2 <span className="text-slate-400">(опционально)</span>
                </label>
                <FileUploader
                  file={secondFile}
                  onFileSelect={setSecondFile}
                  accept={FILE_ACCEPT}
                />
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => handleDialogChange(false)}
              disabled={isCreating}
            >
              Отмена
            </Button>
            <Button onClick={() => void handleCreateRepository()} disabled={isCreating}>
              {isCreating ? 'Создание и сравнение...' : 'Создать репозиторий'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
