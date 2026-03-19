import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { FileUploader } from '../components/FileUploader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '../components/ui/dialog';
import { Badge } from '../components/ui/badge';
import { ArrowUpRight, Clock, FolderPlus, GitBranch, Plus } from 'lucide-react';
import { Repository } from '../types';
import { createRepository, getRepositories } from '../utils/repositories';
import { toast } from 'sonner';

const FILE_ACCEPT = {
  'application/pdf': ['.pdf'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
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

export function HomePage() {
  const navigate = useNavigate();
  const [repositories, setRepositories] = useState<Repository[]>([]);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [repositoryName, setRepositoryName] = useState('');
  const [firstFile, setFirstFile] = useState<File | null>(null);
  const [secondFile, setSecondFile] = useState<File | null>(null);

  useEffect(() => {
    setRepositories(getRepositories());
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

  const handleCreateRepository = () => {
    const files = [firstFile, secondFile].filter((file): file is File => file !== null);

    if (files.length === 0) {
      toast.error('Добавьте хотя бы один документ');
      return;
    }

    const repository = createRepository({
      name: repositoryName,
      files,
    });

    setRepositories(getRepositories());
    setIsCreateOpen(false);
    resetForm();
    toast.success('Репозиторий создан');
    navigate(`/repositories/${repository.id}`);
  };

  const repositoryCards = repositories.map((repository) => {
    const latestDocument = repository.documents[repository.documents.length - 1];
    const isReady = repository.documents.length >= 2;

    return (
      <Link
        key={repository.id}
        to={`/repositories/${repository.id}`}
        className="group block h-full"
      >
        <Card className="h-full border-slate-200 shadow-sm transition-all hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md">
          <CardHeader className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-2">
                <CardTitle className="text-lg text-slate-900">{repository.name}</CardTitle>
                <CardDescription className="text-sm leading-6 text-slate-600">
                  {repository.summary}
                </CardDescription>
              </div>
              <Badge variant="secondary" className="shrink-0">
                {formatVersionLabel(repository.documents.length)}
              </Badge>
            </div>

            <div className="flex flex-wrap gap-2">
              <Badge
                variant="outline"
                className={isReady ? 'border-blue-200 text-blue-700' : 'border-slate-200 text-slate-600'}
              >
                {isReady ? 'Готов к сравнению' : 'Ждет обновление'}
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="rounded-xl bg-slate-50 p-4">
              <p className="mb-1 text-xs font-medium uppercase tracking-[0.16em] text-slate-500">
                Последний файл
              </p>
              <p className="truncate text-sm font-medium text-slate-900">
                {latestDocument?.name}
              </p>
            </div>

            <div className="flex items-center justify-between text-sm text-slate-500">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4" />
                <span>{formatDate(repository.updatedAt)}</span>
              </div>
              <div className="flex items-center gap-2 text-slate-700 transition-colors group-hover:text-blue-600">
                <span>Открыть</span>
                <ArrowUpRight className="w-4 h-4" />
              </div>
            </div>
          </CardContent>
        </Card>
      </Link>
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <GitBranch className="w-4 h-4" />
          <span>Документы как репозитории</span>
        </div>
        <div>
          <h2 className="text-3xl font-semibold text-slate-900">Репозитории</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
            Откройте любой репозиторий, чтобы посмотреть историю версий, таблицу изменений
            и загрузить новый документ.
          </p>
        </div>
      </div>

      <Dialog open={isCreateOpen} onOpenChange={handleDialogChange}>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <DialogTrigger asChild>
            <button
              type="button"
              className="flex min-h-[280px] flex-col justify-between rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-left shadow-sm transition-colors hover:border-slate-400 hover:bg-slate-50"
            >
              <div className="space-y-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <Plus className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-slate-900">Добавить новый</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-600">
                    Создайте репозиторий и загрузите один или два документа сразу.
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between text-sm text-slate-500">
                <span>Новый репозиторий</span>
                <FolderPlus className="w-4 h-4" />
              </div>
            </button>
          </DialogTrigger>

          {repositoryCards}
        </div>

        <DialogContent className="max-w-2xl border-slate-200">
          <DialogHeader>
            <DialogTitle>Новый репозиторий</DialogTitle>
            <DialogDescription>
              Название можно задать вручную, либо оно будет взято из первого файла.
            </DialogDescription>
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
            <Button variant="outline" onClick={() => handleDialogChange(false)}>
              Отмена
            </Button>
            <Button onClick={handleCreateRepository}>Создать репозиторий</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
