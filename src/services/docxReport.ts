import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  ImageRun,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  VerticalAlignTable,
  WidthType,
} from 'docx';
import type {
  MovingAverageOrder,
  MovingAverageResult,
  PatternDiagnosis,
  SeriesStatistics,
  TimeSeriesDataset,
} from '../engine/types.ts';
import {
  EMPTY_VALUE,
  formatAverageCell,
  formatDeviationCell,
  formatDeviationHeader,
  formatPmcName,
  formatRawValue,
} from '../engine/format.ts';
import { getMovingAverageSeriesView } from '../engine/movingAverages.ts';
import type { CapturedChart, ReportChartBadge } from './chartCapture.ts';
import { getReportSeriesClassifications } from './reportData.ts';
import type { ReportPalette } from './reportTheme.ts';
import { docxColor, mixWithWhite } from './reportTheme.ts';

export interface DocxReportChart extends CapturedChart {
  heading: string;
  caption: string;
  badges: ReportChartBadge[];
}

export interface DocxReportInput {
  dataset: TimeSeriesDataset;
  maResult: MovingAverageResult;
  statistics: SeriesStatistics;
  diagnosis: PatternDiagnosis;
  selectedOrders: MovingAverageOrder[];
  includeDeviations: boolean;
  statement: string;
  charts: DocxReportChart[];
  palette: ReportPalette;
}

interface DeviationSummary {
  order: MovingAverageOrder;
  count: number;
  positive: number;
  negative: number;
  meanSigned: number | null;
  meanAbsolute: number | null;
  maxAbsolute: { value: number; label: string } | null;
}

const PERIOD_LABELS: Record<string, string> = {
  mes: 'Mensual',
  trimestre: 'Trimestral',
  semana: 'Semanal',
  dia: 'Diario',
  anio: 'Anual',
  periodo: 'Periodo genérico',
};

function headingParagraph(text: string, palette: ReportPalette, pageBreakBefore = false): Paragraph {
  return new Paragraph({
    pageBreakBefore,
    spacing: { before: 220, after: 120 },
    keepNext: true,
    children: [
      new TextRun({
        text,
        bold: true,
        size: 28,
        color: docxColor(palette.text),
        font: 'Aptos Display',
      }),
    ],
  });
}

function bodyParagraph(
  children: TextRun[],
  options: { after?: number; before?: number; alignment?: (typeof AlignmentType)[keyof typeof AlignmentType] } = {},
): Paragraph {
  return new Paragraph({
    alignment: options.alignment,
    spacing: { before: options.before ?? 0, after: options.after ?? 100, line: 276 },
    children,
  });
}

function labelRun(label: string, palette: ReportPalette, color?: string): TextRun {
  return new TextRun({
    text: label,
    bold: true,
    size: 19,
    color: docxColor(color ?? palette.text),
    font: 'Aptos',
  });
}

function valueRun(value: string, palette: ReportPalette, color?: string): TextRun {
  return new TextRun({
    text: value,
    size: 19,
    color: docxColor(color ?? palette.text),
    font: 'Aptos',
  });
}

function tableCell(
  children: Paragraph[],
  options: {
    fill?: string;
    width?: number;
    alignment?: (typeof AlignmentType)[keyof typeof AlignmentType];
    palette: ReportPalette;
  },
): TableCell {
  return new TableCell({
    width: options.width ? { size: options.width, type: WidthType.PERCENTAGE } : undefined,
    verticalAlign: VerticalAlignTable.CENTER,
    shading: options.fill
      ? { fill: docxColor(options.fill), type: ShadingType.CLEAR, color: 'auto' }
      : undefined,
    margins: { top: 90, bottom: 90, left: 90, right: 90 },
    children,
  });
}

function buildDeviationSummaries(
  maResult: MovingAverageResult,
  selectedOrders: MovingAverageOrder[],
): DeviationSummary[] {
  return selectedOrders.map((order) => {
    const series = getMovingAverageSeriesView(maResult, 'pmc', order);
    const deviations = series.rows.flatMap((row) => {
      if (row.value === null) return [];
      return [{ label: row.label, value: maResult.rows[row.index].value - row.value }];
    });

    if (deviations.length === 0) {
      return {
        order,
        count: 0,
        positive: 0,
        negative: 0,
        meanSigned: null,
        meanAbsolute: null,
        maxAbsolute: null,
      };
    }

    const total = deviations.reduce((sum, item) => sum + item.value, 0);
    const absoluteTotal = deviations.reduce((sum, item) => sum + Math.abs(item.value), 0);
    const maxAbsolute = deviations.reduce((current, item) =>
      Math.abs(item.value) > Math.abs(current.value) ? item : current,
    );

    return {
      order,
      count: deviations.length,
      positive: deviations.filter((item) => item.value > 0).length,
      negative: deviations.filter((item) => item.value < 0).length,
      meanSigned: total / deviations.length,
      meanAbsolute: absoluteTotal / deviations.length,
      maxAbsolute: { value: maxAbsolute.value, label: maxAbsolute.label },
    };
  });
}

function classificationRuns(
  items: Array<{ name: string; color: string; label: string }>,
  palette: ReportPalette,
): TextRun[] {
  const runs: TextRun[] = [];
  items.forEach((item, index) => {
    if (index > 0) {
      runs.push(new TextRun({ text: '   ·   ', color: docxColor(palette.muted), size: 17 }));
    }
    runs.push(
      new TextRun({
        text: `${item.name}: `,
        bold: true,
        color: docxColor(item.color),
        size: 18,
        font: 'Consolas',
      }),
      new TextRun({
        text: item.label,
        bold: true,
        color: docxColor(item.color),
        size: 18,
        font: 'Consolas',
      }),
    );
  });
  return runs;
}

export function buildDocxFilename(datasetTitle: string): string {
  const base = datasetTitle
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase()
    .slice(0, 54) || 'serie';
  const date = new Date().toISOString().slice(0, 10);
  return `${base}-reporte-pmc-${date}.docx`;
}

export async function buildDocxReport(input: DocxReportInput): Promise<Blob> {
  const {
    dataset,
    maResult,
    statistics,
    diagnosis,
    selectedOrders,
    includeDeviations,
    statement,
    charts,
    palette,
  } = input;

  const sortedOrders = [...selectedOrders].sort((a, b) => a - b);
  const pmcViews = new Map(
    sortedOrders.map((order) => [order, getMovingAverageSeriesView(maResult, 'pmc', order)]),
  );
  const pmcClassifications = getReportSeriesClassifications(
    dataset,
    maResult,
    diagnosis,
    sortedOrders,
    ['pmc'],
  ).filter((item) => item.mode === 'pmc');
  const deviationSummaries = buildDeviationSummaries(maResult, sortedOrders);
  const patternLabel =
    diagnosis.predominant === 'mixto'
      ? 'Mixto'
      : diagnosis.predominant.charAt(0).toUpperCase() + diagnosis.predominant.slice(1);
  const statementParagraphs = (statement.trim() || 'Sin enunciado adicional registrado.')
    .split(/\n+/)
    .filter((line) => line.trim().length > 0);
  const perOrderColumns = sortedOrders.length * (includeDeviations ? 2 : 1);
  const tableWidthPerOrder = perOrderColumns > 0 ? (100 - 14 - 12) / perOrderColumns : 0;

  const tableHeader = new TableRow({
    tableHeader: true,
    children: [
      tableCell(
        [
          new Paragraph({
            alignment: AlignmentType.LEFT,
            children: [new TextRun({ text: 'Periodo', bold: true, size: 17, color: docxColor(palette.muted) })],
          }),
        ],
        { fill: mixWithWhite(palette.text, 0.9), width: 14, palette },
      ),
      tableCell(
        [
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            children: [
              new TextRun({
                text: `Y_t (${dataset.unit})`,
                bold: true,
                size: 17,
                color: docxColor(palette.muted),
              }),
            ],
          }),
        ],
        { fill: mixWithWhite(palette.text, 0.9), width: 12, palette },
      ),
      ...sortedOrders.flatMap((order) => {
        const color = palette.series[order];
        const view = pmcViews.get(order);
        const cells = [
          tableCell(
            [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                spacing: { after: 20 },
                children: [
                  new TextRun({
                    text: formatPmcName(order),
                    bold: true,
                    size: 17,
                    color: docxColor(color),
                    font: 'Consolas',
                  }),
                ],
              }),
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: `${view?.valueCount ?? 0} valores`,
                    size: 14,
                    color: docxColor(palette.muted),
                    font: 'Consolas',
                  }),
                ],
              }),
            ],
            { fill: mixWithWhite(color, 0.87), width: tableWidthPerOrder, palette },
          ),
        ];

        if (includeDeviations) {
          cells.push(
            tableCell(
              [
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  children: [
                    new TextRun({
                      text: formatDeviationHeader(order),
                      bold: true,
                      size: 15,
                      color: docxColor(palette.muted),
                      font: 'Consolas',
                    }),
                  ],
                }),
              ],
              { fill: mixWithWhite(palette.text, 0.92), width: tableWidthPerOrder, palette },
            ),
          );
        }

        return cells;
      }),
    ],
  });

  const tableRows = maResult.rows.map((row, rowIndex) =>
    new TableRow({
      children: [
        tableCell(
          [
            new Paragraph({
              children: [
                new TextRun({
                  text: `${String(row.periodNumber).padStart(2, '0')} · `,
                  color: docxColor(palette.muted),
                  size: 16,
                  font: 'Consolas',
                }),
                new TextRun({
                  text: row.label,
                  color: docxColor(palette.text),
                  size: 17,
                  bold: true,
                }),
              ],
            }),
          ],
          {
            fill: mixWithWhite(palette.text, rowIndex % 2 === 0 ? 0.98 : 0.94),
            width: 14,
            palette,
          },
        ),
        tableCell(
          [
            new Paragraph({
              alignment: AlignmentType.RIGHT,
              children: [
                new TextRun({
                  text: formatRawValue(row.value),
                  size: 17,
                  color: docxColor(palette.text),
                  font: 'Consolas',
                }),
              ],
            }),
          ],
          {
            fill: mixWithWhite(palette.text, rowIndex % 2 === 0 ? 0.98 : 0.94),
            width: 12,
            palette,
          },
        ),
        ...sortedOrders.flatMap((order) => {
          const cmaValue = pmcViews.get(order)?.rows[row.index].value ?? null;
          const deviation = cmaValue === null ? null : row.value - cmaValue;
          const cells = [
            tableCell(
              [
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  children: [
                    new TextRun({
                      text: cmaValue === null ? EMPTY_VALUE : formatAverageCell(cmaValue),
                      size: 17,
                      color: docxColor(cmaValue === null ? palette.muted : palette.text),
                      font: 'Consolas',
                    }),
                  ],
                }),
              ],
              {
                fill: mixWithWhite(palette.text, rowIndex % 2 === 0 ? 0.98 : 0.94),
                width: tableWidthPerOrder,
                palette,
              },
            ),
          ];

          if (includeDeviations) {
            cells.push(
              tableCell(
                [
                  new Paragraph({
                    alignment: AlignmentType.RIGHT,
                    children: [
                      new TextRun({
                        text: formatDeviationCell(deviation),
                        size: 16,
                        bold: deviation !== null,
                        color: docxColor(
                          deviation === null
                            ? palette.muted
                            : deviation >= 0
                              ? palette.positive
                              : palette.negative,
                        ),
                        font: 'Consolas',
                      }),
                    ],
                  }),
                ],
                {
                  fill: mixWithWhite(palette.text, rowIndex % 2 === 0 ? 0.98 : 0.94),
                  width: tableWidthPerOrder,
                  palette,
                },
              ),
            );
          }

          return cells;
        }),
      ],
    }),
  );

  const header = new Header({
    children: [
      new Paragraph({
        alignment: AlignmentType.RIGHT,
        spacing: { after: 0 },
        children: [
          new TextRun({
            text: 'SERIES ESTADÍSTICAS  ·  REPORTE PMC',
            bold: true,
            size: 15,
            color: docxColor(palette.muted),
            font: 'Consolas',
          }),
        ],
      }),
    ],
  });
  const footer = new Footer({
    children: [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [
          new TextRun({
            text: 'Documento generado localmente en el cliente · Promedios móviles centrados',
            size: 14,
            color: docxColor(palette.muted),
            font: 'Aptos',
          }),
        ],
      }),
    ],
  });

  const summaryParagraphs: Paragraph[] = [
    bodyParagraph(
      [
        labelRun('Tendencia general: ', palette, palette.accent),
        valueRun(
          `${statistics.trend.direction} con pendiente ${formatRawValue(statistics.trend.slope)} por periodo, ` +
            `variación ${statistics.trend.percentChange >= 0 ? '+' : ''}${formatRawValue(statistics.trend.percentChange)}% ` +
            `y R² = ${statistics.trend.rSquared.toFixed(2)}. El rango observado va de ` +
            `${formatRawValue(statistics.min.value)} (${statistics.min.label}) a ` +
            `${formatRawValue(statistics.max.value)} (${statistics.max.label}).`,
          palette,
        ),
      ],
    ),
    bodyParagraph(
      [
        labelRun('Comportamiento predominante: ', palette, palette.accent),
        valueRun(
          `${patternLabel}. Índices estimados: estacional ${(diagnosis.estacional.score * 100).toFixed(0)}%, ` +
            `cíclico ${(diagnosis.ciclico.score * 100).toFixed(0)}% y aleatorio ` +
            `${(diagnosis.aleatorio.score * 100).toFixed(0)}%.`,
          palette,
        ),
      ],
    ),
    bodyParagraph(
      [
        labelRun('Clasificación de los PMC activos: ', palette, palette.accent),
        ...classificationRuns(
          pmcClassifications.map((item) => ({
            name: item.name,
            color: palette.series[item.order!],
            label: item.classification?.label ?? 'Sin datos',
          })),
          palette,
        ),
      ],
    ),
  ];

  for (const summary of deviationSummaries) {
    const color = palette.series[summary.order];
    const behavior =
      summary.meanAbsolute === null || statistics.stdDev === 0
        ? 'No hay suficientes valores para evaluar el comportamiento de las desviaciones.'
        : summary.meanAbsolute / statistics.stdDev <= 0.35
          ? 'Las desviaciones se mantienen contenidas frente a la variabilidad total.'
          : summary.meanAbsolute / statistics.stdDev <= 0.6
            ? 'Las desviaciones presentan una magnitud moderada frente a la variabilidad total.'
            : 'Las desviaciones son altas y concentran una parte importante de la variabilidad.';
    const detail =
      summary.count === 0
        ? 'No se generaron desviaciones porque el PMC no cubre ningún periodo con este orden.'
        : `Media firmada ${formatDeviationCell(summary.meanSigned)}, desviación absoluta media ${formatAverageCell(summary.meanAbsolute)}, ` +
          `${summary.positive} positivas y ${summary.negative} negativas; el mayor apartamiento aparece en ` +
          `${summary.maxAbsolute?.label ?? '—'} (${formatDeviationCell(summary.maxAbsolute?.value ?? null)}). ${behavior}`;

    summaryParagraphs.push(
      bodyParagraph(
        [
          new TextRun({
            text: `${formatPmcName(summary.order)}: `,
            bold: true,
            size: 18,
            color: docxColor(color),
            font: 'Consolas',
          }),
          valueRun(detail, palette),
        ],
      ),
    );
  }

  const chartParagraphs: Paragraph[] = [];
  if (charts.length === 0) {
    chartParagraphs.push(
      bodyParagraph([
        valueRun('No se pudieron capturar las gráficas de esta vista.', palette, palette.muted),
      ]),
    );
  }
  charts.forEach((chart, index) => {
    const height = Math.round((620 * chart.height) / chart.width);
    chartParagraphs.push(
      new Paragraph({
        spacing: { before: index === 0 ? 0 : 220, after: 90 },
        keepNext: true,
        children: [
          new TextRun({
            text: `Gráfica ${index + 1}. ${chart.heading}`,
            bold: true,
            size: 21,
            color: docxColor(palette.accent),
            font: 'Aptos',
          }),
        ],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 80 },
        children: [
          new ImageRun({
            data: chart.data,
            type: 'png',
            transformation: { width: 620, height },
            altText: {
              name: chart.heading,
              title: chart.heading,
              description: chart.caption,
            },
          }),
        ],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 40 },
        children: [
          new TextRun({
            text: chart.caption,
            italics: true,
            size: 16,
            color: docxColor(palette.muted),
            font: 'Aptos',
          }),
        ],
      }),
      bodyParagraph(
        classificationRuns(
          chart.badges.map((badge) => ({
            name: badge.name,
            color: badge.color,
            label: badge.classification,
          })),
          palette,
        ),
        { after: 180 },
      ),
    );
  });

  const document = new Document({
    title: `Reporte PMC · ${dataset.title}`,
    subject: 'Promedios móviles centrados',
    creator: 'Series Estadísticas',
    description: 'Reporte local con tabla PMC, gráficas y clasificación de patrones.',
    styles: {
      default: {
        document: {
          run: {
            font: 'Aptos',
            size: 19,
            color: docxColor(palette.text),
          },
          paragraph: {
            spacing: { after: 100, line: 276 },
          },
        },
      },
    },
    sections: [
      {
        headers: { default: header },
        footers: { default: footer },
        properties: {
          page: {
            margin: { top: 700, right: 650, bottom: 700, left: 650 },
          },
        },
        children: [
          new Paragraph({
            spacing: { after: 30 },
            children: [
              new TextRun({
                text: 'REPORTE ESTADÍSTICO',
                bold: true,
                size: 16,
                color: docxColor(palette.accent),
                font: 'Consolas',
                characterSpacing: 30,
              }),
            ],
          }),
          new Paragraph({
            spacing: { after: 80 },
            children: [
              new TextRun({
                text: dataset.title,
                bold: true,
                size: 40,
                color: docxColor(palette.text),
                font: 'Aptos Display',
              }),
            ],
          }),
          new Paragraph({
            spacing: { after: 180 },
            children: [
              new TextRun({
                text: 'Promedios Móviles Centrados · análisis local de series de tiempo',
                size: 18,
                color: docxColor(palette.muted),
                font: 'Aptos',
              }),
            ],
          }),

          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            layout: TableLayoutType.FIXED,
            borders: {
              top: { style: BorderStyle.SINGLE, size: 4, color: docxColor(palette.border) },
              bottom: { style: BorderStyle.SINGLE, size: 4, color: docxColor(palette.border) },
              left: { style: BorderStyle.SINGLE, size: 4, color: docxColor(palette.border) },
              right: { style: BorderStyle.SINGLE, size: 4, color: docxColor(palette.border) },
              insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: docxColor(palette.border) },
              insideVertical: { style: BorderStyle.SINGLE, size: 4, color: docxColor(palette.border) },
            },
            rows: [
              new TableRow({
                children: [
                  tableCell(
                    [
                      new Paragraph({
                        children: [labelRun('Periodos', palette, palette.muted)],
                      }),
                    ],
                    { fill: mixWithWhite(palette.text, 0.94), width: 18, palette },
                  ),
                  tableCell(
                    [
                      new Paragraph({
                        children: [valueRun(String(maResult.rows.length), palette)],
                      }),
                    ],
                    { fill: mixWithWhite(palette.text, 0.98), width: 32, palette },
                  ),
                  tableCell(
                    [
                      new Paragraph({
                        children: [labelRun('Unidad', palette, palette.muted)],
                      }),
                    ],
                    { fill: mixWithWhite(palette.text, 0.94), width: 18, palette },
                  ),
                  tableCell(
                    [
                      new Paragraph({
                        children: [valueRun(dataset.unit, palette)],
                      }),
                    ],
                    { fill: mixWithWhite(palette.text, 0.98), width: 32, palette },
                  ),
                ],
              }),
              new TableRow({
                children: [
                  tableCell(
                    [
                      new Paragraph({
                        children: [labelRun('Periodicidad', palette, palette.muted)],
                      }),
                    ],
                    { fill: mixWithWhite(palette.text, 0.94), width: 18, palette },
                  ),
                  tableCell(
                    [
                      new Paragraph({
                        children: [valueRun(PERIOD_LABELS[dataset.periodType] ?? dataset.periodType, palette)],
                      }),
                    ],
                    { fill: mixWithWhite(palette.text, 0.98), width: 32, palette },
                  ),
                  tableCell(
                    [
                      new Paragraph({
                        children: [labelRun('Órdenes PMC', palette, palette.muted)],
                      }),
                    ],
                    { fill: mixWithWhite(palette.text, 0.94), width: 18, palette },
                  ),
                  tableCell(
                    [
                      new Paragraph({
                        children: [
                          valueRun(
                            sortedOrders.length > 0
                              ? sortedOrders.map((order) => formatPmcName(order)).join(', ')
                              : 'Sin órdenes activos',
                            palette,
                          ),
                        ],
                      }),
                    ],
                    { fill: mixWithWhite(palette.text, 0.98), width: 32, palette },
                  ),
                ],
              }),
            ],
          }),

          headingParagraph('Enunciado del análisis', palette),
          ...statementParagraphs.map((line) =>
            bodyParagraph([valueRun(line, palette)], { after: 70 }),
          ),

          headingParagraph('Tabla de Promedios Móviles Centrados (PMC)', palette),
          bodyParagraph([
            valueRun(
              'Se incluyen únicamente los PMC. Las columnas de desviación se muestran cuando están activas en la aplicación.',
              palette,
              palette.muted,
            ),
          ]),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            layout: TableLayoutType.FIXED,
            borders: {
              top: { style: BorderStyle.SINGLE, size: 4, color: docxColor(palette.border) },
              bottom: { style: BorderStyle.SINGLE, size: 4, color: docxColor(palette.border) },
              left: { style: BorderStyle.SINGLE, size: 4, color: docxColor(palette.border) },
              right: { style: BorderStyle.SINGLE, size: 4, color: docxColor(palette.border) },
              insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: docxColor(palette.border) },
              insideVertical: { style: BorderStyle.SINGLE, size: 4, color: docxColor(palette.border) },
            },
            rows: [tableHeader, ...tableRows],
          }),
          headingParagraph('Gráficas y clasificación', palette, true),
          ...chartParagraphs,
          headingParagraph('Resumen interpretativo', palette, true),
          ...summaryParagraphs,
        ],
      },
    ],
  });

  return Packer.toBlob(document);
}
