import { useState } from 'react';
import { useNavigate } from 'react-router';
import { FileUploader } from '../components/FileUploader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Alert, AlertDescription } from '../components/ui/alert';
import { Button } from '../components/ui/button';
import { ArrowRight, CheckCircle2, AlertTriangle, Info } from 'lucide-react';
import { Badge } from '../components/ui/badge';

export function HomePage() {
  const navigate = useNavigate();
  const [oldFile, setOldFile] = useState<File | null>(null);
  const [newFile, setNewFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const handleCompare = () => {
    if (!oldFile || !newFile) return;

    setIsProcessing(true);

    // Симуляция обработки файлов
    setTimeout(() => {
      // Создаем ID для сравнения
      const comparisonId = Date.now().toString();
      
      // Сохраняем данные в localStorage для демонстрации
      const comparison = {
        id: comparisonId,
        oldFileName: oldFile.name,
        newFileName: newFile.name,
        date: new Date().toISOString(),
      };
      
      const history = JSON.parse(localStorage.getItem('comparisons') || '[]');
      history.unshift(comparison);
      localStorage.setItem('comparisons', JSON.stringify(history));

      setIsProcessing(false);
      navigate(`/comparison/${comparisonId}`);
    }, 2000);
  };

  const canCompare = oldFile && newFile;

  return (
    <div className="space-y-8">
      {/* Hero Section */}
      <div className="text-center space-y-4">
        <h2 className="text-4xl font-bold text-slate-900">
          Сравнение редакций нормативных актов
        </h2>
        <p className="text-lg text-slate-600 max-w-3xl mx-auto">
          AI-инструмент для автоматического выявления структурных и семантических различий 
          с проверкой соответствия белорусскому законодательству
        </p>
      </div>

      {/* Info Cards */}
      <div className="grid md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <div className="bg-green-100 p-2 rounded-lg">
                <CheckCircle2 className="w-5 h-5 text-green-600" />
              </div>
              <CardTitle className="text-base">Структурный анализ</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <CardDescription>
              Автоматическое выявление всех изменений в структуре документа
            </CardDescription>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <div className="bg-yellow-100 p-2 rounded-lg">
                <AlertTriangle className="w-5 h-5 text-yellow-600" />
              </div>
              <CardTitle className="text-base">Семантический анализ</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <CardDescription>
              Выявление изменений юридического смысла формулировок
            </CardDescription>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <div className="bg-blue-100 p-2 rounded-lg">
                <Info className="w-5 h-5 text-blue-600" />
              </div>
              <CardTitle className="text-base">Проверка соответствия</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <CardDescription>
              Анализ соответствия иерархии белорусского законодательства
            </CardDescription>
          </CardContent>
        </Card>
      </div>

      {/* Upload Section */}
      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle>Загрузите документы для сравнения</CardTitle>
          <CardDescription>
            Поддерживаются форматы .docx и .pdf
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid md:grid-cols-2 gap-6">
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-sm font-medium text-slate-700">
                  Старая редакция
                </label>
                {oldFile && (
                  <Badge variant="secondary" className="gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    Загружен
                  </Badge>
                )}
              </div>
              <FileUploader
                onFileSelect={setOldFile}
                accept={{ 
                  'application/pdf': ['.pdf'],
                  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx']
                }}
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-sm font-medium text-slate-700">
                  Новая редакция
                </label>
                {newFile && (
                  <Badge variant="secondary" className="gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    Загружен
                  </Badge>
                )}
              </div>
              <FileUploader
                onFileSelect={setNewFile}
                accept={{ 
                  'application/pdf': ['.pdf'],
                  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx']
                }}
              />
            </div>
          </div>

          {canCompare && (
            <Alert className="bg-blue-50 border-blue-200">
              <Info className="h-4 w-4 text-blue-600" />
              <AlertDescription className="text-blue-900">
                Файлы готовы к сравнению. Нажмите кнопку ниже для начала анализа.
              </AlertDescription>
            </Alert>
          )}

          <Button
            onClick={handleCompare}
            disabled={!canCompare || isProcessing}
            className="w-full gap-2"
            size="lg"
          >
            {isProcessing ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Обработка документов...
              </>
            ) : (
              <>
                Начать сравнение
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Features Section */}
      <Card className="bg-gradient-to-br from-blue-50 to-indigo-50 border-blue-200">
        <CardHeader>
          <CardTitle>Возможности системы</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-2 gap-4">
            <ul className="space-y-2">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-5 h-5 text-green-600 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-slate-700">
                  Визуализация изменений с цветовой маркировкой рисков
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-5 h-5 text-green-600 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-slate-700">
                  Автоматическая генерация таблицы сравнения
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-5 h-5 text-green-600 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-slate-700">
                  Ссылки на конкретные статьи законодательства
                </span>
              </li>
            </ul>
            <ul className="space-y-2">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-5 h-5 text-green-600 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-slate-700">
                  Экспорт отчета в .docx с комментариями
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-5 h-5 text-green-600 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-slate-700">
                  Выявление потенциальных противоречий
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-5 h-5 text-green-600 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-slate-700">
                  Поддержка иерархии белорусского законодательства
                </span>
              </li>
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
