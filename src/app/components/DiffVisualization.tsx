import { Change } from '../types';
import { Badge } from './ui/badge';
import { Card, CardContent } from './ui/card';
import { CheckCircle2, AlertTriangle, AlertCircle, ExternalLink } from 'lucide-react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from './ui/accordion';

interface DiffVisualizationProps {
  changes: Change[];
}

const getRiskColor = (level: string) => {
  switch (level) {
    case 'safe':
      return 'bg-green-50 border-green-200';
    case 'warning':
      return 'bg-yellow-50 border-yellow-200';
    case 'danger':
      return 'bg-red-50 border-red-200';
    default:
      return 'bg-slate-50 border-slate-200';
  }
};

const getRiskIcon = (level: string) => {
  switch (level) {
    case 'safe':
      return <CheckCircle2 className="w-5 h-5 text-green-600" />;
    case 'warning':
      return <AlertTriangle className="w-5 h-5 text-yellow-600" />;
    case 'danger':
      return <AlertCircle className="w-5 h-5 text-red-600" />;
    default:
      return null;
  }
};

const getRiskLabel = (level: string) => {
  switch (level) {
    case 'safe':
      return 'Безопасно';
    case 'warning':
      return 'Проверить';
    case 'danger':
      return 'Критично';
    default:
      return null;
  }
};

const getRiskBadge = (level: string) => {
  const riskLabel = getRiskLabel(level);

  if (!riskLabel) {
    return null;
  }

  const className =
    level === 'safe'
      ? 'bg-green-100 text-green-800 hover:bg-green-100'
      : level === 'warning'
        ? 'bg-yellow-100 text-yellow-800 hover:bg-yellow-100'
        : 'bg-red-100 text-red-800 hover:bg-red-100';

  return <Badge className={className}>{riskLabel}</Badge>;
};

const normalizeLabel = (label: string) => label.trim().replace(/\s+/g, ' ').toLowerCase();

export function DiffVisualization({ changes }: DiffVisualizationProps) {
  return (
    <div className="space-y-4">
      <Accordion type="multiple" className="space-y-3">
        {changes.map((change, index) => {
          const riskLabel = getRiskLabel(change.riskLevel);
          const showRiskBadge =
            riskLabel == null || normalizeLabel(change.section) !== normalizeLabel(riskLabel);

          return (
            <AccordionItem
              key={index}
              value={`change-${index}`}
              className={`rounded-lg border-2 last:border-b-2 ${getRiskColor(change.riskLevel)}`}
            >
              <AccordionTrigger className="px-4 hover:no-underline">
                <div className="flex flex-1 items-start gap-3 text-left">
                  {getRiskIcon(change.riskLevel)}
                  <div className="flex-1">
                    <div className="mb-1 flex flex-wrap items-center gap-2">
                      <span className="font-medium text-slate-900">{change.section}</span>
                      {showRiskBadge ? getRiskBadge(change.riskLevel) : null}
                    </div>
                    <p className="whitespace-normal break-words text-sm leading-5 text-slate-600">
                      {change.description}
                    </p>
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-4 pb-4">
                <div className="space-y-4 mt-2">
                {/* Old vs New */}
                  <div className="grid md:grid-cols-2 gap-4">
                    <div>
                      <p className="text-xs font-medium text-slate-500 mb-2">БЫЛО</p>
                      <Card className="bg-red-50/50 border-red-200">
                        <CardContent className="p-3">
                          <p className="text-sm text-slate-800 line-through decoration-red-500">
                            {change.oldText}
                          </p>
                        </CardContent>
                      </Card>
                    </div>
                    <div>
                      <p className="text-xs font-medium text-slate-500 mb-2">СТАЛО</p>
                      <Card className="bg-green-50/50 border-green-200">
                        <CardContent className="p-3">
                          <p className="text-sm text-slate-800 font-medium">
                            {change.newText}
                          </p>
                        </CardContent>
                      </Card>
                    </div>
                  </div>

                  {/* Legal Reference */}
                  {change.legalReference && (
                    <div className="bg-white/70 rounded-lg p-4 border border-slate-200">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1">
                          <p className="text-xs font-medium text-slate-500 mb-1">
                            ССЫЛКА НА ЗАКОНОДАТЕЛЬСТВО
                          </p>
                          <p className="text-sm text-slate-900 font-medium mb-2">
                            {change.legalReference.law}
                          </p>
                          <p className="text-sm text-slate-700">
                            {change.legalReference.article}
                          </p>
                        </div>
                        <a
                          href={change.legalReference.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1 whitespace-nowrap text-xs text-primary-foreground transition-opacity hover:opacity-80"
                        >
                          Открыть на pravo.by
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </div>
                  )}

                  {/* Recommendation */}
                  {change.recommendation && (
                    <div className={`rounded-lg p-4 border-2 ${
                      change.riskLevel === 'danger'
                        ? 'bg-red-50 border-red-300'
                        : change.riskLevel === 'warning'
                        ? 'bg-yellow-50 border-yellow-300'
                        : 'bg-green-50 border-green-300'
                    }`}>
                      <p className="text-xs font-medium text-slate-500 mb-1">РЕКОМЕНДАЦИЯ</p>
                      <p className="text-sm text-slate-800">{change.recommendation}</p>
                    </div>
                  )}
                </div>
              </AccordionContent>
            </AccordionItem>
          );
        })}
      </Accordion>

      {changes.length === 0 && (
        <Card>
          <CardContent className="p-12 text-center">
            <CheckCircle2 className="w-12 h-12 text-green-500 mx-auto mb-3" />
            <p className="text-slate-600">Изменений не обнаружено</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
