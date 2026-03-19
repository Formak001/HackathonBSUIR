import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { ArrowLeft, Clock, Download, FileText, GitBranch, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { DiffVisualization } from '../components/DiffVisualization';
import { FileUploader } from '../components/FileUploader';
import { ComparisonTable } from '../components/ComparisonTable';
import { RiskSummary } from '../components/RiskSummary';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { Repository } from '../types';
import {
  appendDocumentToRepository,
  buildComparisonData,
  getRepositoryById,
} from '../utils/repositories';

const FILE_ACCEPT = {
  'application/pdf': ['.pdf'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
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

export function RepositoryPage() {
  const { id } = useParams();
  const [repository, setRepository] = useState<Repository | null>(null);
  const [nextFile, setNextFile] = useState<File | null>(null);
  const [activeTab, setActiveTab] = useState('changes');

  useEffect(() => {
    if (!id) {
      setRepository(null);
      return;
    }

    setRepository(getRepositoryById(id));
  }, [id]);

  const comparisonData = repository ? buildComparisonData(repository) : null;
  const totalChanges = comparisonData?.changes.length ?? 0;
  const safeChanges =
    comparisonData?.changes.filter((change) => change.riskLevel === 'safe').length ?? 0;
  const warningChanges =
    comparisonData?.changes.filter((change) => change.riskLevel === 'warning').length ?? 0;
  const dangerChanges =
    comparisonData?.changes.filter((change) => change.riskLevel === 'danger').length ?? 0;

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
    setActiveTab(updatedRepository.documents.length > 1 ? 'changes' : 'history');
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

  if (!repository) {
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

  const latestDocument = repository.documents[repository.documents.length - 1];
  const previousDocument =
    repository.documents.length > 1
      ? repository.documents[repository.documents.length - 2]
      : null;
  const versionHistory = [...repository.documents].reverse();

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm text-slate-500 transition-colors hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" />
          Все репозитории
        </Link>

        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <Badge variant="secondary">{formatVersionLabel(repository.documents.length)}</Badge>
              <Badge
                variant="outline"
                className={
                  comparisonData
                    ? 'border-blue-200 text-blue-700'
                    : 'border-slate-200 text-slate-600'
                }
              >
                {comparisonData ? 'Есть сравнение' : 'Нужна вторая версия'}
              </Badge>
            </div>

            <div>
              <h1 className="text-3xl font-semibold text-slate-900">{repository.name}</h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
                {repository.summary}
              </p>
            </div>

            <div className="flex flex-wrap gap-4 text-sm text-slate-500">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4" />
                <span>Обновлен {formatDate(repository.updatedAt)}</span>
              </div>
              <div className="flex items-center gap-2">
                <GitBranch className="w-4 h-4" />
                <span>{latestDocument.name}</span>
              </div>
            </div>
          </div>

          {comparisonData && (
            <Button onClick={handleExport} variant="outline" className="gap-2 border-slate-200">
              <Download className="w-4 h-4" />
              Выгрузить отчет
            </Button>
          )}
        </div>
      </div>

      <Card className="border-slate-200 shadow-sm">
        <CardHeader>
          <CardTitle>Обновить репозиторий</CardTitle>
          <CardDescription>
            Загрузите новую версию документа. Последние две версии используются для
            сравнения.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 lg:flex-row lg:items-end">
          <div className="flex-1">
            <FileUploader file={nextFile} onFileSelect={setNextFile} accept={FILE_ACCEPT} />
          </div>
          <Button onClick={handleAddDocument} disabled={!nextFile} className="gap-2 lg:min-w-44">
            <Upload className="w-4 h-4" />
            Добавить файл
          </Button>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="border-slate-200 shadow-sm">
          <CardHeader className="pb-3">
            <CardDescription>Предыдущая версия</CardDescription>
            <CardTitle className="text-base">
              {previousDocument ? previousDocument.name : 'Пока нет'}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-slate-500">
            {previousDocument
              ? `Загружен ${formatDate(previousDocument.uploadedAt)}`
              : 'Добавьте еще один документ, чтобы начать сравнение.'}
          </CardContent>
        </Card>

        <Card className="border-slate-200 shadow-sm">
          <CardHeader className="pb-3">
            <CardDescription>Текущая версия</CardDescription>
            <CardTitle className="text-base">{latestDocument.name}</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-slate-500">
            Загружен {formatDate(latestDocument.uploadedAt)}
          </CardContent>
        </Card>
      </div>

      {comparisonData ? (
        <RiskSummary
          safe={safeChanges}
          warning={warningChanges}
          danger={dangerChanges}
          totalChanges={totalChanges}
        />
      ) : (
        <Card className="border-slate-200 shadow-sm">
          <CardContent className="p-8">
            <h2 className="text-lg font-semibold text-slate-900">Сравнение появится здесь</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
              Сейчас в репозитории только одна версия. Добавьте еще один файл, и на этой
              странице автоматически появятся изменения, таблица и история версий.
            </p>
          </CardContent>
        </Card>
      )}

      <Card className="border-slate-200 shadow-sm">
        <CardHeader>
          <CardTitle>Содержимое репозитория</CardTitle>
          <CardDescription>
            История версий, визуальные изменения и табличное сравнение последних файлов.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="grid h-auto w-full grid-cols-3 bg-slate-100">
              <TabsTrigger value="changes">Изменения</TabsTrigger>
              <TabsTrigger value="table">Таблица</TabsTrigger>
              <TabsTrigger value="history">История</TabsTrigger>
            </TabsList>

            <TabsContent value="changes" className="mt-6">
              {comparisonData ? (
                <DiffVisualization changes={comparisonData.changes} />
              ) : (
                <Card className="border-slate-200 shadow-none">
                  <CardContent className="p-6 text-sm text-slate-600">
                    Визуальное сравнение станет доступно после загрузки второй версии.
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            <TabsContent value="table" className="mt-6">
              {comparisonData ? (
                <ComparisonTable changes={comparisonData.changes} />
              ) : (
                <Card className="border-slate-200 shadow-none">
                  <CardContent className="p-6 text-sm text-slate-600">
                    Таблица изменений появится, когда в репозитории будет хотя бы две версии.
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            <TabsContent value="history" className="mt-6">
              <div className="space-y-3">
                {versionHistory.map((document, index) => (
                  <div
                    key={document.id}
                    className="flex items-start justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4"
                  >
                    <div className="flex items-start gap-3">
                      <div className="rounded-lg bg-slate-100 p-2 text-slate-600">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-medium text-slate-900">{document.name}</p>
                          {index === 0 && (
                            <Badge variant="secondary" className="bg-blue-100 text-blue-700">
                              Текущая
                            </Badge>
                          )}
                        </div>
                        <p className="mt-1 text-sm text-slate-500">
                          {formatDate(document.uploadedAt)}
                        </p>
                      </div>
                    </div>

                    <p className="shrink-0 text-sm text-slate-500">{document.sizeKb} KB</p>
                  </div>
                ))}
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}
