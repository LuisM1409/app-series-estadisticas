import type { ReportPalette } from './reportTheme.ts';

export interface ReportChartBadge {
  name: string;
  color: string;
  classification: string;
}

export interface ReportChartLegendItem {
  label: string;
  color: string;
  dashed?: boolean;
}

export interface CaptureChartOptions {
  title: string;
  subtitle: string;
  legend: ReportChartLegendItem[];
  badges: ReportChartBadge[];
  palette: ReportPalette;
}

export interface CapturedChart {
  data: Uint8Array;
  width: number;
  height: number;
}

const REPORT_WIDTH = 1200;
const PADDING = 30;
const CHART_WIDTH = REPORT_WIDTH - PADDING * 2;

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function inlineComputedSvgStyles(source: SVGSVGElement, clone: SVGSVGElement): void {
  const paintProperties = [
    'fill',
    'fill-opacity',
    'stroke',
    'stroke-width',
    'stroke-dasharray',
    'stroke-linecap',
    'stroke-linejoin',
    'stroke-opacity',
    'opacity',
    'font-family',
    'font-size',
    'font-style',
    'font-weight',
    'letter-spacing',
    'text-anchor',
    'dominant-baseline',
    'stop-color',
    'stop-opacity',
  ];
  const sourceNodes = [source, ...Array.from(source.querySelectorAll('*'))];
  const cloneNodes = [clone, ...Array.from(clone.querySelectorAll('*'))];

  sourceNodes.forEach((sourceNode, index) => {
    const cloneNode = cloneNodes[index];
    if (!(sourceNode instanceof Element) || !(cloneNode instanceof Element)) return;

    const computed = getComputedStyle(sourceNode);
    cloneNode.removeAttribute('style');
    for (const property of paintProperties) {
      const value = computed.getPropertyValue(property).trim();
      if (value) cloneNode.setAttribute(property, value);
    }
  });
}

function serializeChartSvg(source: SVGSVGElement): {
  markup: string;
  width: number;
  height: number;
} {
  const bounds = source.getBoundingClientRect();
  const viewBox = (source.getAttribute('viewBox') ?? '')
    .split(/[\s,]+/)
    .map((part) => Number(part))
    .filter((part) => Number.isFinite(part));

  const width = Math.max(320, Math.round(bounds.width || viewBox[2] || 800));
  const height = Math.max(180, Math.round(bounds.height || viewBox[3] || 320));
  const clone = source.cloneNode(true) as SVGSVGElement;

  inlineComputedSvgStyles(source, clone);
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');
  clone.setAttribute('width', String(width));
  clone.setAttribute('height', String(height));
  clone.setAttribute('viewBox', source.getAttribute('viewBox') ?? `0 0 ${width} ${height}`);
  clone.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  clone.setAttribute('overflow', 'visible');

  return {
    markup: new XMLSerializer().serializeToString(clone),
    width,
    height,
  };
}

function legendRows(items: ReportChartLegendItem[]): ReportChartLegendItem[][] {
  const rows: ReportChartLegendItem[][] = [];
  for (let index = 0; index < items.length; index += 2) {
    rows.push(items.slice(index, index + 2));
  }
  return rows;
}

function buildReportSvg(
  chartMarkup: string,
  chartWidth: number,
  chartHeight: number,
  options: CaptureChartOptions,
): { markup: string; height: number } {
  const { palette } = options;
  const chartTop = 108;
  const chartScale = CHART_WIDTH / chartWidth;
  const scaledChartHeight = Math.max(220, Math.round(chartHeight * chartScale));
  const legendTop = chartTop + scaledChartHeight + 28;
  const legend = legendRows(options.legend);
  const legendHeight = legend.length * 28;
  const badgesTop = legendTop + legendHeight + 30;
  const badgeColumns = 3;
  const badgeWidth = Math.floor((CHART_WIDTH - 16 * (badgeColumns - 1)) / badgeColumns);
  const badgeRows = Math.ceil(options.badges.length / badgeColumns);
  const badgesHeight = options.badges.length > 0 ? badgeRows * 44 + 24 : 0;
  const totalHeight = badgesTop + badgesHeight + 34;
  const generatedAt = new Date().toLocaleDateString('es-ES', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const legendMarkup = legend
    .map((row, rowIndex) =>
      row
        .map((item, columnIndex) => {
          const x = PADDING + columnIndex * (CHART_WIDTH / 2);
          const y = legendTop + rowIndex * 28 + 8;
          return `
            <line x1="${x}" y1="${y}" x2="${x + 26}" y2="${y}" stroke="${escapeXml(item.color)}" stroke-width="4" ${item.dashed ? 'stroke-dasharray="7 5"' : ''} stroke-linecap="round" />
            <text x="${x + 36}" y="${y + 5}" fill="${escapeXml(palette.muted)}" font-family="Aptos, Segoe UI, sans-serif" font-size="17">${escapeXml(item.label)}</text>`;
        })
        .join(''),
    )
    .join('');

  const badgesMarkup = options.badges
    .map((badge, index) => {
      const column = index % badgeColumns;
      const row = Math.floor(index / badgeColumns);
      const x = PADDING + column * (badgeWidth + 16);
      const y = badgesTop + row * 44;
      return `
        <rect x="${x}" y="${y}" width="${badgeWidth}" height="34" rx="9" fill="${escapeXml(palette.elevated)}" stroke="${escapeXml(badge.color)}" stroke-width="1.5" />
        <circle cx="${x + 16}" cy="${y + 17}" r="5" fill="${escapeXml(badge.color)}" />
        <text x="${x + 29}" y="${y + 22}" font-family="Aptos, Segoe UI, sans-serif" font-size="15" fill="${escapeXml(palette.muted)}">${escapeXml(badge.name)}</text>
        <text x="${x + badgeWidth - 12}" y="${y + 22}" text-anchor="end" font-family="Aptos, Segoe UI, sans-serif" font-size="15" font-weight="700" fill="${escapeXml(badge.color)}">${escapeXml(badge.classification)}</text>`;
    })
    .join('');

  const markup = `<?xml version="1.0" encoding="UTF-8"?>
  <svg xmlns="http://www.w3.org/2000/svg" width="${REPORT_WIDTH}" height="${totalHeight}" viewBox="0 0 ${REPORT_WIDTH} ${totalHeight}">
    <rect x="0" y="0" width="${REPORT_WIDTH}" height="${totalHeight}" rx="26" fill="${escapeXml(palette.surface)}" stroke="${escapeXml(palette.border)}" stroke-width="2" />
    <rect x="0" y="0" width="${REPORT_WIDTH}" height="8" rx="4" fill="${escapeXml(palette.accent)}" />
    <text x="${PADDING}" y="51" font-family="Aptos, Segoe UI, sans-serif" font-size="30" font-weight="700" fill="${escapeXml(palette.text)}">${escapeXml(options.title)}</text>
    <text x="${PADDING}" y="82" font-family="Aptos, Segoe UI, sans-serif" font-size="18" fill="${escapeXml(palette.muted)}">${escapeXml(options.subtitle)}</text>
    <text x="${REPORT_WIDTH - PADDING}" y="46" text-anchor="end" font-family="Aptos, Segoe UI, sans-serif" font-size="14" font-weight="700" fill="${escapeXml(palette.accent)}">SERIES ESTADÍSTICAS</text>
    <text x="${REPORT_WIDTH - PADDING}" y="70" text-anchor="end" font-family="Aptos, Segoe UI, sans-serif" font-size="13" fill="${escapeXml(palette.muted)}">${escapeXml(generatedAt)}</text>
    <rect x="${PADDING}" y="${chartTop}" width="${CHART_WIDTH}" height="${scaledChartHeight}" rx="18" fill="${escapeXml(palette.background)}" stroke="${escapeXml(palette.border)}" stroke-width="1" />
    <svg x="${PADDING + 8}" y="${chartTop + 8}" width="${CHART_WIDTH - 16}" height="${scaledChartHeight - 16}" viewBox="0 0 ${chartWidth} ${chartHeight}" preserveAspectRatio="xMidYMid meet">${chartMarkup}</svg>
    ${legendMarkup}
    ${options.badges.length > 0 ? `<text x="${PADDING}" y="${badgesTop - 9}" font-family="Aptos, Segoe UI, sans-serif" font-size="13" font-weight="700" letter-spacing="1.5" fill="${escapeXml(palette.muted)}">CLASIFICACIÓN DE SERIES ACTIVAS</text>` : ''}
    ${badgesMarkup}
  </svg>`;

  return { markup, height: totalHeight };
}

function canvasToPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('No se pudo convertir la gráfica a PNG.'));
    }, 'image/png');
  });
}

export async function captureChartElement(
  element: HTMLElement | null,
  options: CaptureChartOptions,
): Promise<CapturedChart | null> {
  if (!element) return null;
  if (document.fonts?.ready) await document.fonts.ready;

  const source = element.querySelector('svg.recharts-surface') ?? element.querySelector('svg');
  if (!(source instanceof SVGSVGElement)) {
    throw new Error('La gráfica aún no está disponible para exportar.');
  }

  const chart = serializeChartSvg(source);
  const report = buildReportSvg(chart.markup, chart.width, chart.height, options);
  const svgBlob = new Blob([report.markup], { type: 'image/svg+xml;charset=utf-8' });
  const objectUrl = URL.createObjectURL(svgBlob);

  try {
    const image = new Image();
    image.decoding = 'async';
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error('No se pudo renderizar la gráfica para el reporte.'));
      image.src = objectUrl;
    });

    const scale = 2.5;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(REPORT_WIDTH * scale);
    canvas.height = Math.round(report.height * scale);
    const context = canvas.getContext('2d');
    if (!context) throw new Error('El dispositivo no pudo crear el lienzo del reporte.');
    context.fillStyle = options.palette.surface;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);

    const png = await canvasToPng(canvas);
    return {
      data: new Uint8Array(await png.arrayBuffer()),
      width: REPORT_WIDTH,
      height: report.height,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
