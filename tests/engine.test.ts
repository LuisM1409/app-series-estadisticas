import { describe, expect, it } from 'vitest';
import {
  computeAllMovingAverages,
  computeCenteredMA,
  computeTrailingSMA,
  getMovingAverageSeriesView,
} from '../src/engine/movingAverages.ts';
import {
  analyzeSeriesStatistics,
  classifyMovingAverageSeries,
  getDominantPattern,
} from '../src/engine/statistics.ts';
import { EXAMPLE_PRESETS } from '../src/engine/presets.ts';
import { TimeSeriesPoint } from '../src/engine/types.ts';

function toPoints(values: number[]): TimeSeriesPoint[] {
  return values.map((v, i) => ({ id: `p-${i}`, label: `P${i + 1}`, value: v }));
}

describe('Motor de Promedios Móviles (PMS y PMC)', () => {
  it('calcula correctamente PMS alineado al final y pronóstico a 1 paso para k=3,4,5,6', () => {
    const pts = toPoints([10, 20, 30, 40, 50, 60, 70]);
    const res = computeAllMovingAverages(pts);

    // k=3: índice 2 -> (10+20+30)/3 = 20; índice 6 -> (50+60+70)/3 = 60
    expect(res.rows[0].smaEnd[3]).toBeNull();
    expect(res.rows[1].smaEnd[3]).toBeNull();
    expect(res.rows[2].smaEnd[3]).toBe(20);
    expect(res.rows[6].smaEnd[3]).toBe(60);

    // Pronóstico colocado en fila objetivo t (índice 3 recibe promedio de 0..2 = 20)
    expect(res.rows[2].smaForecast[3]).toBeNull();
    expect(res.rows[3].smaForecast[3]).toBe(20);
    expect(res.accuracy[3].nextForecast).toBe(60);

    // k=4: índice 3 -> (10+20+30+40)/4 = 25; índice 6 -> (40+50+60+70)/4 = 55
    expect(res.rows[2].smaEnd[4]).toBeNull();
    expect(res.rows[3].smaEnd[4]).toBe(25);
    expect(res.rows[6].smaEnd[4]).toBe(55);
    expect(res.accuracy[4].nextForecast).toBe(55);

    // k=5: índice 4 -> 30; índice 6 -> 50
    expect(res.rows[4].smaEnd[5]).toBe(30);
    expect(res.rows[6].smaEnd[5]).toBe(50);

    // k=6: índice 5 -> 35; índice 6 -> 45
    expect(res.rows[5].smaEnd[6]).toBe(35);
    expect(res.rows[6].smaEnd[6]).toBe(45);
  });

  it('calcula correctamente PMC impar (k=3, 5) alineado al centro', () => {
    const pts = toPoints([10, 20, 30, 50, 70, 90]);
    const res = computeAllMovingAverages(pts);

    // PMC(3) en índice 1: (10+20+30)/3 = 20; bordes nulos
    expect(res.rows[0].cma[3]).toBeNull();
    expect(res.rows[1].cma[3]).toBe(20);
    expect(res.rows[2].cma[3]).toBeCloseTo(33.3333, 3);
    expect(res.rows[5].cma[3]).toBeNull();

    // PMC(5) en índice 2: (10+20+30+50+70)/5 = 36; índice 3: (20+30+50+70+90)/5 = 52
    expect(res.rows[1].cma[5]).toBeNull();
    expect(res.rows[2].cma[5]).toBe(36);
    expect(res.rows[3].cma[5]).toBe(52);
    expect(res.rows[4].cma[5]).toBeNull();
  });

  it('calcula PMC par con un único promedio simple alineado (k=4 y k=6)', () => {
    const pts = toPoints([12, 16, 20, 24, 28, 32, 36, 40]);
    const res = computeAllMovingAverages(pts);

    // k=4 produce 5 valores en las filas índice 2..6. Cada valor es una sola ventana simple.
    // PMC(4) índice 2 = (12+16+20+24)/4 = 18 (no (18+22)/2)
    expect(res.intermediateEvenMAs[4][0].value).toBe(18);
    expect(res.intermediateEvenMAs[4][1].value).toBe(22);
    expect(res.intermediateEvenMAs[4]).toHaveLength(5);
    expect(res.intermediateEvenMAs[4][0].centerPosition).toBe(3);
    expect(res.rows[0].cma[4]).toBeNull();
    expect(res.rows[1].cma[4]).toBeNull();
    expect(res.rows[2].cma[4]).toBe(18);
    expect(res.rows[3].cma[4]).toBe(22);
    expect(res.rows[4].cma[4]).toBe(26);
    expect(res.rows[5].cma[4]).toBe(30);
    expect(res.rows[6].cma[4]).toBe(34);
    expect(res.rows[7].cma[4]).toBeNull();

    // k=6 produce 3 valores en las filas índice 3..5 con ventanas simples consecutivas.
    expect(res.intermediateEvenMAs[6][0].value).toBe(22);
    expect(res.intermediateEvenMAs[6][1].value).toBe(26);
    expect(res.intermediateEvenMAs[6][2].value).toBe(30);
    expect(res.intermediateEvenMAs[6]).toHaveLength(3);
    expect(res.rows[2].cma[6]).toBeNull();
    expect(res.rows[3].cma[6]).toBe(22);
    expect(res.rows[4].cma[6]).toBe(26);
    expect(res.rows[5].cma[6]).toBe(30);
    expect(res.rows[6].cma[6]).toBeNull();
    expect(res.rows[7].cma[6]).toBeNull();
  });

  it('mantiene valores, posiciones y cobertura idénticos en las vistas PMC pares', () => {
    for (const preset of EXAMPLE_PRESETS) {
      const res = computeAllMovingAverages(preset.dataset.points);
      for (const order of [4, 6] as const) {
        const windows = res.intermediateEvenMAs[order];
        expect(windows).toHaveLength(Math.max(0, preset.dataset.points.length - order + 1));
        const populatedRows = res.rows
          .map((row, index) => ({ row, index }))
          .filter(({ row }) => row.cma[order] !== null);

        expect(windows).toHaveLength(populatedRows.length);
        expect(windows.map((item) => item.centerPosition - 1)).toEqual(
          populatedRows.map(({ index }) => index),
        );
        windows.forEach((item) => {
          expect(res.rows[item.centerPosition - 1].cma[order]).toBe(item.value);
        });
      }
    }
  });

  it('clasifica cada serie activa PMS/PMC con una de las tres categorías visibles', () => {
    const preset = EXAMPLE_PRESETS.find((p) => p.id === 'ciclo-industrial-20t')!;
    const res = computeAllMovingAverages(preset.dataset.points);
    const stats = analyzeSeriesStatistics(preset.dataset, res);

    expect(getDominantPattern(stats.heuristicDiagnosis).label).toBe('Cíclico');

    for (const order of [4, 6] as const) {
      for (const mode of ['pms', 'pmc'] as const) {
        const classification = classifyMovingAverageSeries(
          preset.dataset,
          res,
          mode,
          order,
        );
        expect(classification).not.toBeNull();
        expect(['Cíclico', 'Estacional', 'Aleatorio']).toContain(
          classification?.label,
        );
      }
    }
  });

  it('mantiene PMS de arrastre y aplica PMC simple alineada en ordenes pares', () => {
    const months = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
    const points = toPoints([100, 110, 120, 130, 140, 150, 160, 170, 180, 190, 200, 210]).map(
      (point, index) => ({ ...point, label: months[index] }),
    );
    const res = computeAllMovingAverages(points);

    const pms4 = getMovingAverageSeriesView(res, 'pms', 4);
    const pmc4 = getMovingAverageSeriesView(res, 'pmc', 4);
    expect(pms4.valueCount).toBe(9);
    expect(res.accuracy[4].sampleCount).toBe(8);
    expect(pmc4.valueCount).toBe(9);
    expect(res.intermediateEvenMAs[4]).toHaveLength(9);
    expect(res.intermediateEvenMAs[4][8].spanLabel).toBe('Sep – Dic');
    expect(res.intermediateEvenMAs[4][8].centerPosition).toBe(11);
    expect(pms4.rows.map((row) => row.value)).toEqual(res.rows.map((row) => row.smaEnd[4]));
    expect(pmc4.rows.map((row) => row.value)).toEqual(res.rows.map((row) => row.cma[4]));
    expect(pms4.rows[pms4.firstValueIndex!].label).toBe('Abr');
    expect(pms4.rows[pms4.lastValueIndex!].label).toBe('Dic');
    expect(pmc4.rows[pmc4.firstValueIndex!].label).toBe('Mar');
    expect(pmc4.rows[pmc4.lastValueIndex!].label).toBe('Nov');
    expect(pmc4.rows[0].value).toBeNull();
    expect(pmc4.rows[1].value).toBeNull();
    expect(pmc4.rows[10].value).toBe(195);
    expect(pmc4.rows[11].value).toBeNull();

    const pms6 = getMovingAverageSeriesView(res, 'pms', 6);
    const pmc6 = getMovingAverageSeriesView(res, 'pmc', 6);
    expect(pms6.valueCount).toBe(7);
    expect(res.accuracy[6].sampleCount).toBe(6);
    expect(pmc6.valueCount).toBe(7);
    expect(res.intermediateEvenMAs[6]).toHaveLength(7);
    expect(res.intermediateEvenMAs[6][6].spanLabel).toBe('Jul – Dic');
    expect(res.intermediateEvenMAs[6][6].centerPosition).toBe(10);
    expect(pms6.rows.map((row) => row.value)).toEqual(res.rows.map((row) => row.smaEnd[6]));
    expect(pmc6.rows.map((row) => row.value)).toEqual(res.rows.map((row) => row.cma[6]));
    expect(pms6.rows[pms6.firstValueIndex!].label).toBe('Jun');
    expect(pms6.rows[pms6.lastValueIndex!].label).toBe('Dic');
    expect(pmc6.rows[pmc6.firstValueIndex!].label).toBe('Abr');
    expect(pmc6.rows[pmc6.lastValueIndex!].label).toBe('Oct');
    expect(pmc6.rows[0].value).toBeNull();
    expect(pmc6.rows[1].value).toBeNull();
    expect(pmc6.rows[2].value).toBeNull();
    expect(pmc6.rows[9].value).toBe(185);
    expect(pmc6.rows[10].value).toBeNull();
    expect(pmc6.rows[11].value).toBeNull();
  });

  it('maneja ceros y series cortas sin errores ni NaN', () => {
    const pts = toPoints([0, 10, 0, 20]);
    const res = computeAllMovingAverages(pts);
    expect(res.accuracy[3].mape).toBeCloseTo(83.33, 2);

    const ptsZeroTarget = toPoints([10, 20, 30, 0]);
    const resZero = computeAllMovingAverages(ptsZeroTarget);
    expect(resZero.accuracy[3].mape).toBeNull();
    expect(resZero.accuracy[3].mad).toBe(20);
    expect(resZero.rows[3].cma[6]).toBeNull();
    expect(computeTrailingSMA([10, 20], 3)).toEqual([null, null]);
    expect(computeCenteredMA(toPoints([10, 20, 30]), 4).centered).toEqual([null, null, null]);
    expect(computeCenteredMA(toPoints([10, 20, 30, 40]), 4).centered).toEqual([
      null,
      null,
      25,
      null,
    ]);
  });
});

describe('Motor Estadístico y Diagnóstico de Patrones', () => {
  it('detecta estacionalidad alta en consumo eléctrico de 24 meses', () => {
    const preset = EXAMPLE_PRESETS.find((p) => p.id === 'consumo-electrico-24m')!;
    const ma = computeAllMovingAverages(preset.dataset.points);
    const stats = analyzeSeriesStatistics(preset.dataset, ma);

    expect(stats.periodicity.hasMultiCycleCoverage).toBe(true);
    expect(stats.heuristicDiagnosis.estacional.presence).toBe('Alto');
    expect(stats.heuristicDiagnosis.predominant).toBe('estacional');
  });

  it('detecta comportamiento cíclico alto en índice industrial de 20 trimestres', () => {
    const preset = EXAMPLE_PRESETS.find((p) => p.id === 'ciclo-industrial-20t')!;
    const ma = computeAllMovingAverages(preset.dataset.points);
    const stats = analyzeSeriesStatistics(preset.dataset, ma);

    expect(stats.heuristicDiagnosis.ciclico.presence).toBe('Alto');
    expect(stats.heuristicDiagnosis.predominant).toBe('ciclico');
  });

  it('detecta componente aleatorio alto en incidencias cloud irregulares', () => {
    const preset = EXAMPLE_PRESETS.find((p) => p.id === 'incidencias-cloud-14d')!;
    const ma = computeAllMovingAverages(preset.dataset.points);
    const stats = analyzeSeriesStatistics(preset.dataset, ma);

    expect(stats.heuristicDiagnosis.aleatorio.presence).toBe('Alto');
    expect(stats.heuristicDiagnosis.predominant).toBe('aleatorio');
  });

  it('identifica tendencia y repuntes estacionales en monitores gamer (12 meses)', () => {
    const preset = EXAMPLE_PRESETS.find((p) => p.id === 'monitores-gamer')!;
    const ma = computeAllMovingAverages(preset.dataset.points);
    const stats = analyzeSeriesStatistics(preset.dataset, ma);

    expect(stats.trend.direction).toBe('ascendente');
    expect(stats.trend.rSquared).toBeGreaterThan(0.5);
    expect(['Alto', 'Moderado']).toContain(stats.heuristicDiagnosis.estacional.presence);
  });
});
