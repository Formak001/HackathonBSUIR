import { Document, Packer, Paragraph, TextRun, Table, TableCell, TableRow, WidthType, AlignmentType } from 'docx';
import { saveAs } from 'file-saver';
import { ComparisonData } from '../types';

export async function exportToDocx(data: ComparisonData) {
  const doc = new Document({
    sections: [
      {
        properties: {},
        children: [
          // Заголовок
          new Paragraph({
            children: [
              new TextRun({
                text: 'ОТЧЕТ О СРАВНЕНИИ РЕДАКЦИЙ НОРМАТИВНОГО АКТА',
                bold: true,
                size: 32,
              }),
            ],
            alignment: AlignmentType.CENTER,
            spacing: { after: 400 },
          }),

          // Информация о документах
          new Paragraph({
            children: [
              new TextRun({
                text: 'Информация о сравниваемых документах',
                bold: true,
                size: 28,
              }),
            ],
            spacing: { before: 200, after: 200 },
          }),

          new Paragraph({
            children: [
              new TextRun({
                text: 'Старая редакция: ',
                bold: true,
              }),
              new TextRun({
                text: data.oldDocument.name,
              }),
            ],
            spacing: { after: 100 },
          }),

          new Paragraph({
            children: [
              new TextRun({
                text: 'Новая редакция: ',
                bold: true,
              }),
              new TextRun({
                text: data.newDocument.name,
              }),
            ],
            spacing: { after: 100 },
          }),

          new Paragraph({
            children: [
              new TextRun({
                text: 'Дата анализа: ',
                bold: true,
              }),
              new TextRun({
                text: new Date().toLocaleDateString('ru-RU'),
              }),
            ],
            spacing: { after: 400 },
          }),

          // Сводка
          new Paragraph({
            children: [
              new TextRun({
                text: 'Сводка изменений',
                bold: true,
                size: 28,
              }),
            ],
            spacing: { before: 200, after: 200 },
          }),

          new Paragraph({
            children: [
              new TextRun({
                text: `Всего обнаружено изменений: ${data.changes.length}`,
              }),
            ],
            spacing: { after: 100 },
          }),

          new Paragraph({
            children: [
              new TextRun({
                text: `Безопасных: ${data.changes.filter(c => c.riskLevel === 'safe').length}`,
                color: '22c55e',
              }),
            ],
            spacing: { after: 100 },
          }),

          new Paragraph({
            children: [
              new TextRun({
                text: `Требуют проверки: ${data.changes.filter(c => c.riskLevel === 'warning').length}`,
                color: 'eab308',
              }),
            ],
            spacing: { after: 100 },
          }),

          new Paragraph({
            children: [
              new TextRun({
                text: `Критических: ${data.changes.filter(c => c.riskLevel === 'danger').length}`,
                color: 'ef4444',
              }),
            ],
            spacing: { after: 400 },
          }),

          // Таблица изменений
          new Paragraph({
            children: [
              new TextRun({
                text: 'Детальная таблица изменений',
                bold: true,
                size: 28,
              }),
            ],
            spacing: { before: 200, after: 200 },
          }),

          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              // Header row
              new TableRow({
                children: [
                  new TableCell({
                    children: [new Paragraph('Раздел')],
                    shading: { fill: 'e2e8f0' },
                  }),
                  new TableCell({
                    children: [new Paragraph('Было')],
                    shading: { fill: 'e2e8f0' },
                  }),
                  new TableCell({
                    children: [new Paragraph('Стало')],
                    shading: { fill: 'e2e8f0' },
                  }),
                  new TableCell({
                    children: [new Paragraph('Статья закона')],
                    shading: { fill: 'e2e8f0' },
                  }),
                  new TableCell({
                    children: [new Paragraph('Риск')],
                    shading: { fill: 'e2e8f0' },
                  }),
                  new TableCell({
                    children: [new Paragraph('Рекомендация')],
                    shading: { fill: 'e2e8f0' },
                  }),
                ],
              }),
              // Data rows
              ...data.changes.map(
                (change) =>
                  new TableRow({
                    children: [
                      new TableCell({
                        children: [new Paragraph(change.section)],
                      }),
                      new TableCell({
                        children: [
                          new Paragraph({
                            children: [
                              new TextRun({
                                text: change.oldText,
                                strike: true,
                                color: 'ef4444',
                              }),
                            ],
                          }),
                        ],
                      }),
                      new TableCell({
                        children: [
                          new Paragraph({
                            children: [
                              new TextRun({
                                text: change.newText,
                                bold: true,
                                color: '22c55e',
                              }),
                            ],
                          }),
                        ],
                      }),
                      new TableCell({
                        children: [
                          new Paragraph(change.legalReference?.law || '—'),
                          new Paragraph({
                            children: [
                              new TextRun({
                                text: change.legalReference?.article || '',
                                size: 20,
                              }),
                            ],
                          }),
                          ...(change.legalReference?.link
                            ? [
                                new Paragraph({
                                  children: [
                                    new TextRun({
                                      text: 'Ссылка: ' + change.legalReference.link,
                                      size: 18,
                                      color: '3b82f6',
                                    }),
                                  ],
                                }),
                              ]
                            : []),
                        ],
                      }),
                      new TableCell({
                        children: [
                          new Paragraph({
                            children: [
                              new TextRun({
                                text:
                                  change.riskLevel === 'safe'
                                    ? 'Безопасно'
                                    : change.riskLevel === 'warning'
                                    ? 'Проверка'
                                    : 'Критично',
                                bold: true,
                                color:
                                  change.riskLevel === 'safe'
                                    ? '22c55e'
                                    : change.riskLevel === 'warning'
                                    ? 'eab308'
                                    : 'ef4444',
                              }),
                            ],
                          }),
                        ],
                        shading: {
                          fill:
                            change.riskLevel === 'safe'
                              ? 'dcfce7'
                              : change.riskLevel === 'warning'
                              ? 'fef9c3'
                              : 'fee2e2',
                        },
                      }),
                      new TableCell({
                        children: [new Paragraph(change.recommendation)],
                      }),
                    ],
                  })
              ),
            ],
          }),

          // Подвал
          new Paragraph({
            children: [
              new TextRun({
                text: '\n\nДокумент создан автоматически системой LegalCompare AI',
                italics: true,
                size: 20,
              }),
            ],
            alignment: AlignmentType.CENTER,
            spacing: { before: 400 },
          }),

          new Paragraph({
            children: [
              new TextRun({
                text: `Дата создания: ${new Date().toLocaleString('ru-RU')}`,
                italics: true,
                size: 20,
              }),
            ],
            alignment: AlignmentType.CENTER,
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  saveAs(blob, `Отчет_сравнение_${new Date().getTime()}.docx`);
}