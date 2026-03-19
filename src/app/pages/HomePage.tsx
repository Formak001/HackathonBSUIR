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
    </div>
  );
}
