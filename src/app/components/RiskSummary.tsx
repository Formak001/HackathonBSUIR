import { Card, CardContent } from './ui/card';
import { CheckCircle2, AlertTriangle, AlertCircle } from 'lucide-react';

interface RiskSummaryProps {
  safe: number;
  warning: number;
  danger: number;
  totalChanges: number;
}

export function RiskSummary({ safe, warning, danger, totalChanges }: RiskSummaryProps) {
  const safePercent = Math.round((safe / totalChanges) * 100);
  const warningPercent = Math.round((warning / totalChanges) * 100);
  const dangerPercent = Math.round((danger / totalChanges) * 100);

  return (
    <div className="grid md:grid-cols-4 gap-4">
      <Card className="border-primary/20 bg-accent/20">
        <CardContent className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-500 mb-1">Всего изменений</p>
              <p className="text-3xl font-bold text-slate-900">{totalChanges}</p>
            </div>
            <div className="bg-primary/15 p-3 rounded-lg">
              <AlertCircle className="w-6 h-6 text-primary-foreground" />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="border-green-200 bg-green-50">
        <CardContent className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-green-700 mb-1">Безопасные</p>
              <div className="flex items-baseline gap-2">
                <p className="text-3xl font-bold text-green-900">{safe}</p>
                <p className="text-sm text-green-600">({safePercent}%)</p>
              </div>
            </div>
            <div className="bg-green-200 p-3 rounded-lg">
              <CheckCircle2 className="w-6 h-6 text-green-700" />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="border-yellow-200 bg-yellow-50">
        <CardContent className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-yellow-700 mb-1">Требуют проверки</p>
              <div className="flex items-baseline gap-2">
                <p className="text-3xl font-bold text-yellow-900">{warning}</p>
                <p className="text-sm text-yellow-600">({warningPercent}%)</p>
              </div>
            </div>
            <div className="bg-yellow-200 p-3 rounded-lg">
              <AlertTriangle className="w-6 h-6 text-yellow-700" />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="border-red-200 bg-red-50">
        <CardContent className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-red-700 mb-1">Критические</p>
              <div className="flex items-baseline gap-2">
                <p className="text-3xl font-bold text-red-900">{danger}</p>
                <p className="text-sm text-red-600">({dangerPercent}%)</p>
              </div>
            </div>
            <div className="bg-red-200 p-3 rounded-lg">
              <AlertCircle className="w-6 h-6 text-red-700" />
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
