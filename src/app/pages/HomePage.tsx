import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { FileUploader } from '../components/FileUploader';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '../components/ui/dialog';
import { ArrowUpRight, Clock, FolderPlus, Plus } from 'lucide-react';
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

function formatRepositoryDate(date: string | null) {
  if (!date) {
    return 'Дата недоступна';
  }

  return formatDate(date);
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

      setRepositories(await getRepositories());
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

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-semibold text-slate-900">Репозитории</h2>
      </div>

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
              {isCreating ? 'Создание...' : 'Создать репозиторий'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
