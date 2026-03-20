import { Change } from '../types';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { Badge } from './ui/badge';
import { ExternalLink } from 'lucide-react';
import { ScrollArea } from './ui/scroll-area';

interface ComparisonTableProps {
  changes: Change[];
}

const getRiskBadge = (level: string) => {
  switch (level) {
    case 'safe':
      return (
        <Badge className="bg-green-100 text-green-800 hover:bg-green-100 whitespace-nowrap">
          Безопасно
        </Badge>
      );
    case 'warning':
      return (
        <Badge className="bg-yellow-100 text-yellow-800 hover:bg-yellow-100 whitespace-nowrap">
          Проверить
        </Badge>
      );
    case 'danger':
      return (
        <Badge className="bg-red-100 text-red-800 hover:bg-red-100 whitespace-nowrap">
          Критично
        </Badge>
      );
    default:
      return null;
  }
};

export function ComparisonTable({ changes }: ComparisonTableProps) {
  return (
    <div className="border rounded-lg overflow-hidden">
      <ScrollArea className="h-[600px]">
        <Table>
          <TableHeader className="sticky top-0 z-10 bg-accent/70 backdrop-blur">
            <TableRow>
              <TableHead className="w-[120px]">Раздел</TableHead>
              <TableHead className="w-[250px]">Было</TableHead>
              <TableHead className="w-[250px]">Стало</TableHead>
              <TableHead className="w-[200px]">Статья закона</TableHead>
              <TableHead className="w-[100px]">Риск</TableHead>
              <TableHead>Рекомендация</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {changes.map((change, index) => (
              <TableRow
                key={index}
                className={
                  change.riskLevel === 'danger'
                    ? 'bg-red-50/30'
                    : change.riskLevel === 'warning'
                    ? 'bg-yellow-50/30'
                    : ''
                }
              >
                <TableCell className="font-medium align-top">
                  <div className="text-sm">{change.section}</div>
                </TableCell>
                <TableCell className="align-top">
                  <div className="text-sm text-slate-600 line-through decoration-red-500">
                    {change.oldText}
                  </div>
                </TableCell>
                <TableCell className="align-top">
                  <div className="text-sm text-slate-900 font-medium">{change.newText}</div>
                </TableCell>
                <TableCell className="align-top">
                  {change.legalReference ? (
                    <div className="text-xs space-y-1">
                      <div className="font-medium text-slate-900">
                        {change.legalReference.law}
                      </div>
                      <div className="text-slate-600">{change.legalReference.article}</div>
                      <a
                        href={change.legalReference.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1 text-primary-foreground transition-opacity hover:opacity-80"
                      >
                        pravo.by
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  ) : (
                    <span className="text-xs text-slate-400">—</span>
                  )}
                </TableCell>
                <TableCell className="align-top">{getRiskBadge(change.riskLevel)}</TableCell>
                <TableCell className="align-top">
                  <div className="text-sm text-slate-700">{change.recommendation}</div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </ScrollArea>
    </div>
  );
}
