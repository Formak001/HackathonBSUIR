import { useState } from 'react';
import { useParams } from 'react-router';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Download, FileText, AlertCircle, CheckCircle2, AlertTriangle } from 'lucide-react';
import { DiffVisualization } from '../components/DiffVisualization';
import { ComparisonTable } from '../components/ComparisonTable';
import { RiskSummary } from '../components/RiskSummary';
import { mockComparisonData } from '../data/mockData';
import { toast } from 'sonner';

export function ComparisonPage() {
  const { id } = useParams();
  const [activeTab, setActiveTab] = useState('visualization');
  
  // В реальном приложении данные будут загружаться с сервера
  const data = mockComparisonData;

  const handleExport = async () => {
    try {
      const { exportToDocx } = await import('../utils/export');
      await exportToDocx(data);
      toast.success('Отчет успешно экспортирован');
    } catch (error) {
      toast.error('Ошибка при экспорте отчета');
    }
  };

  const riskCounts = {
    safe: data.changes.filter(c => c.riskLevel === 'safe').length,
    warning: data.changes.filter(c => c.riskLevel === 'warning').length,
    danger: data.changes.filter(c => c.riskLevel === 'danger').length,
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-6">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 mb-2">
              Результаты сравнения документов
            </h1>
            <div className="flex items-center gap-4 text-sm text-slate-600">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4" />
                <span>ID: {id}</span>
              </div>
              <div className="flex items-center gap-2">
                <span>Дата анализа: {new Date().toLocaleDateString('ru-RU')}</span>
              </div>
            </div>
          </div>
          <Button onClick={handleExport} className="gap-2">
            <Download className="w-4 h-4" />
            Экспорт в DOCX
          </Button>
        </div>

        {/* Files Info */}
        <div className="grid md:grid-cols-2 gap-4 mt-6">
          <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg">
            <div className="bg-slate-200 p-2 rounded">
              <FileText className="w-4 h-4 text-slate-600" />
            </div>
            <div>
              <p className="text-xs text-slate-500">Старая редакция</p>
              <p className="text-sm font-medium text-slate-900">{data.oldDocument.name}</p>
            </div>
          </div>
          <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg">
            <div className="bg-blue-100 p-2 rounded">
              <FileText className="w-4 h-4 text-blue-600" />
            </div>
            <div>
              <p className="text-xs text-slate-500">Новая редакция</p>
              <p className="text-sm font-medium text-slate-900">{data.newDocument.name}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Risk Summary */}
      <RiskSummary
        safe={riskCounts.safe}
        warning={riskCounts.warning}
        danger={riskCounts.danger}
        totalChanges={data.changes.length}
      />

      {/* Main Content */}
      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle>Анализ изменений</CardTitle>
          <CardDescription>
            Детальное сравнение документов с выявлением всех структурных и семантических различий
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="visualization" className="gap-2">
                <FileText className="w-4 h-4" />
                Визуализация изменений
              </TabsTrigger>
              <TabsTrigger value="table" className="gap-2">
                <AlertCircle className="w-4 h-4" />
                Таблица сравнения
              </TabsTrigger>
            </TabsList>

            <TabsContent value="visualization" className="mt-6">
              <DiffVisualization changes={data.changes} />
            </TabsContent>

            <TabsContent value="table" className="mt-6">
              <ComparisonTable changes={data.changes} />
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Legal References */}
      <Card>
        <CardHeader>
          <CardTitle>Иерархия законодательства</CardTitle>
          <CardDescription>
            Проверка соответствия нормативной иерархии Республики Беларусь
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[
              'Конституция Республики Беларусь',
              'Решения республиканских референдумов',
              'Законы Республики Беларусь',
              'Декреты и указы Президента Республики Беларусь',
              'Постановления Совета Министров Республики Беларусь',
              'НПА министерств и республиканских органов',
              'Решения местных Советов депутатов',
              'Технические НПА',
            ].map((level, index) => (
              <div
                key={index}
                className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg hover:bg-slate-100 transition-colors"
              >
                <div className="flex items-center justify-center w-8 h-8 bg-blue-100 text-blue-600 rounded-full text-sm font-semibold">
                  {index + 1}
                </div>
                <span className="text-sm text-slate-700">{level}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}