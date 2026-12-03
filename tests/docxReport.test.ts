import { describe, expect, it } from 'vitest';
import { computeAllMovingAverages } from '../src/engine/movingAverages.ts';
import { EXAMPLE_PRESETS } from '../src/engine/presets.ts';
import { analyzeSeriesStatistics } from '../src/engine/statistics.ts';
import { formatDeviationCell, formatPmcName } from '../src/engine/format.ts';
import { buildDocxReport, buildDocxFilename } from '../src/services/docxReport.ts';
import { resolveReportPalette } from '../src/services/reportTheme.ts';

const ONE_PIXEL_PNG = Uint8Array.from(
  atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='),
  (character) => character.charCodeAt(0),
);

describe('Reporte DOCX', () => {
  it('usa las etiquetas y guiones compartidos con la tabla', () => {
    expect(formatPmcName(4)).toBe('PMC(4) SIMPLE');
    expect(formatPmcName(6)).toBe('PMC(6) SIMPLE');
    expect(formatDeviationCell(null)).toBe('—');
    expect(formatDeviationCell(12.5)).toBe('+12,50');
    expect(formatDeviationCell(-4.25)).toBe('-4,25');
  });

  it('genera un archivo Word con tabla PMC, gráficas y resumen', async () => {
    const preset = EXAMPLE_PRESETS[0];
    const maResult = computeAllMovingAverages(preset.dataset.points);
    const statistics = analyzeSeriesStatistics(preset.dataset, maResult);
    const blob = await buildDocxReport({
      dataset: preset.dataset,
      maResult,
      statistics,
      diagnosis: statistics.heuristicDiagnosis,
      selectedOrders: [3, 4, 5, 6],
      includeDeviations: true,
      statement: preset.prompt,
      palette: resolveReportPalette(),
      charts: [
        {
          data: ONE_PIXEL_PNG,
          width: 1200,
          height: 760,
          heading: 'Prueba de gráfica',
          caption: 'Captura sintética de prueba.',
          badges: [
            { name: 'PMC(4) SIMPLE', color: '#F59E0B', classification: 'Estacional' },
          ],
        },
      ],
    });

    const bytes = new Uint8Array(await blob.arrayBuffer());
    expect(blob.type).toBe('application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    expect(bytes.length).toBeGreaterThan(5000);
    expect([bytes[0], bytes[1]]).toEqual([0x50, 0x4b]);
    expect(buildDocxFilename('Ventas mensuales QHD')).toMatch(/reporte-pmc-\d{4}-\d{2}-\d{2}\.docx$/);
  });
});
