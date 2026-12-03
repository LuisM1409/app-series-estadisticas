import {
  computeAllMovingAverages,
  computeLinearTrendParams,
  getMovingAverageSeriesView,
} from './movingAverages.ts';
import {
  ComponentDiagnostic,
  MovingAverageOrder,
  MovingAverageResult,
  PatternDiagnosis,
  PeriodType,
  PresenceLevel,
  SeriesPatternClassification,
  SeriesPatternLabel,
  SeriesStatistics,
  TimeSeriesDataset,
} from './types.ts';

function roundTo(value: number, decimals = 4): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function formatPmcName(order: MovingAverageOrder): string {
  return order % 2 === 0 ? `PMC(${order}) simple` : `PMC(${order})`;
}

function variance(values: number[]): number {
  if (values.length <= 1) return 0;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  return values.reduce((acc, v) => acc + (v - mean) ** 2, 0) / values.length;
}

function computeACF(series: number[], maxLag: number): Array<{ lag: number; value: number }> {
  const n = series.length;
  if (n < 3) return [];
  const mean = series.reduce((a, b) => a + b, 0) / n;
  const denom = series.reduce((acc, v) => acc + (v - mean) ** 2, 0);
  const lags: Array<{ lag: number; value: number }> = [];

  for (let lag = 1; lag <= maxLag; lag++) {
    if (denom === 0) {
      lags.push({ lag, value: 0 });
      continue;
    }
    let num = 0;
    for (let i = lag; i < n; i++) {
      num += (series[i] - mean) * (series[i - lag] - mean);
    }
    lags.push({
      lag,
      value: roundTo(Math.max(-1, Math.min(1, num / denom)), 3),
    });
  }
  return lags;
}

function getExpectedSeasonalPeriod(periodType: PeriodType, n: number): number | null {
  switch (periodType) {
    case 'mes':
      return 12;
    case 'trimestre':
      return 4;
    case 'dia':
      return 7;
    case 'semana':
      return n >= 52 ? 52 : 4;
    case 'anio':
    case 'periodo':
    default:
      return null;
  }
}

function computePeriodogram(detrended: number[]): {
  peakPeriod: number | null;
  strength: number;
} {
  const n = detrended.length;
  if (n < 6) return { peakPeriod: null, strength: 0 };

  const mean = detrended.reduce((a, b) => a + b, 0) / n;
  const centered = detrended.map((v) => v - mean);
  const maxK = Math.floor(n / 2);

  let totalPower = 0;
  let maxPower = 0;
  let bestK = 1;

  for (let k = 1; k <= maxK; k++) {
    let cosSum = 0;
    let sinSum = 0;
    for (let t = 0; t < n; t++) {
      const angle = (2 * Math.PI * k * t) / n;
      cosSum += centered[t] * Math.cos(angle);
      sinSum += centered[t] * Math.sin(angle);
    }
    const power = cosSum * cosSum + sinSum * sinSum;
    totalPower += power;
    if (power > maxPower) {
      maxPower = power;
      bestK = k;
    }
  }

  return {
    peakPeriod: roundTo(n / bestK, 2),
    strength: totalPower > 0 ? roundTo(maxPower / totalPower, 3) : 0,
  };
}

function evaluateQuarterlySubAnnualStructure(detrended: number[], values: number[]): number {
  const n = detrended.length;
  if (n < 8) return 0;
  // Group consecutive months into 4 seasonal quarters of ~n/4 items
  const bucketSize = Math.max(2, Math.floor(n / 4));
  const buckets: number[][] = [[], [], [], []];
  for (let i = 0; i < n; i++) {
    const q = Math.min(3, Math.floor(i / bucketSize));
    buckets[q].push(detrended[i]);
  }
  const bucketMeans = buckets.map((b) => (b.length ? b.reduce((a, c) => a + c, 0) / b.length : 0));
  const totalVar = variance(detrended);
  if (totalVar === 0) return 0;

  let residualSumSq = 0;
  for (let i = 0; i < n; i++) {
    const q = Math.min(3, Math.floor(i / bucketSize));
    residualSumSq += (detrended[i] - bucketMeans[q]) ** 2;
  }
  const residualVar = residualSumSq / n;

  // Also check if major calendar retail/seasonal months stand out cleanly (>1.25 stdDev)
  const valMean = values.reduce((a, b) => a + b, 0) / n;
  const valStd = Math.sqrt(variance(values));
  const hasSharpEndYearOrSummerPeak =
    valStd > 0 && values.some((v) => (v - valMean) / valStd >= 1.15);

  const quarterR2 = Math.max(0, 1 - residualVar / totalVar);
  return roundTo(Math.min(1, quarterR2 * 0.75 + (hasSharpEndYearOrSummerPeak ? 0.25 : 0)), 3);
}

function presenceFromScore(score: number, high = 0.58, moderate = 0.30, low = 0.14): PresenceLevel {
  if (score >= high) return 'Alto';
  if (score >= moderate) return 'Moderado';
  if (score >= low) return 'Bajo';
  return 'No evidente';
}

const SERIES_PATTERN_LABELS: Record<ComponentDiagnostic['component'], SeriesPatternLabel> = {
  ciclico: 'Cíclico',
  estacional: 'Estacional',
  aleatorio: 'Aleatorio',
};

export function getDominantPattern(diagnosis: PatternDiagnosis): SeriesPatternClassification {
  const candidates: SeriesPatternClassification[] = [
    {
      component: 'estacional',
      label: SERIES_PATTERN_LABELS.estacional,
      score: diagnosis.estacional.score,
    },
    {
      component: 'ciclico',
      label: SERIES_PATTERN_LABELS.ciclico,
      score: diagnosis.ciclico.score,
    },
    {
      component: 'aleatorio',
      label: SERIES_PATTERN_LABELS.aleatorio,
      score: diagnosis.aleatorio.score,
    },
  ];

  if (diagnosis.predominant !== 'mixto') {
    const dominant = candidates.find((candidate) => candidate.component === diagnosis.predominant);
    if (dominant) return dominant;
  }

  return [...candidates].sort((a, b) => b.score - a.score)[0];
}

export function classifyMovingAverageSeries(
  dataset: TimeSeriesDataset,
  maResult: MovingAverageResult,
  mode: 'pms' | 'pmc',
  order: MovingAverageOrder,
): SeriesPatternClassification | null {
  const series = getMovingAverageSeriesView(maResult, mode, order);
  const points = series.rows.flatMap((row) => {
    return row.value === null
      ? []
      : [{ id: `${mode}-${order}-${row.index}`, label: row.label, value: row.value }];
  });

  if (points.length < 3) return null;

  const seriesLabel = mode === 'pms' ? `PMS(${order})` : formatPmcName(order);
  const syntheticDataset: TimeSeriesDataset = {
    ...dataset,
    title: `${dataset.title} · ${seriesLabel}`,
    points,
  };
  const syntheticStats = analyzeSeriesStatistics(
    syntheticDataset,
    computeAllMovingAverages(points),
  );

  return getDominantPattern(syntheticStats.heuristicDiagnosis);
}

export function analyzeSeriesStatistics(
  dataset: TimeSeriesDataset,
  maResult: MovingAverageResult,
): SeriesStatistics {
  const points = dataset.points;
  const n = points.length;
  const values = points.map((p) => p.value);

  let minIdx = 0;
  let maxIdx = 0;
  for (let i = 1; i < n; i++) {
    if (values[i] < values[minIdx]) minIdx = i;
    if (values[i] > values[maxIdx]) maxIdx = i;
  }

  const mean = n > 0 ? values.reduce((a, b) => a + b, 0) / n : 0;
  const varTotal = variance(values);
  const stdDev = Math.sqrt(varTotal);
  const cv = mean !== 0 ? Math.abs(stdDev / mean) : 0;

  const { intercept, slope, rSquared } = computeLinearTrendParams(values);
  const detrended = maResult.rows.map((r) => r.detrended);

  const trendStart = intercept;
  const trendEnd = intercept + slope * Math.max(0, n - 1);
  const percentChange =
    Math.abs(trendStart) > 1e-6 ? ((trendEnd - trendStart) / Math.abs(trendStart)) * 100 : 0;

  let direction: 'ascendente' | 'descendente' | 'estable' = 'estable';
  if (rSquared >= 0.12 && Math.abs(percentChange) >= 3) {
    direction = slope >= 0 ? 'ascendente' : 'descendente';
  }

  const maxLag = Math.max(1, Math.min(Math.floor(n / 2), 18));
  const rawAcf = computeACF(values, maxLag);
  const detrendedAcf = computeACF(detrended, maxLag);

  const lag1Raw = rawAcf[0]?.value ?? 0;
  const lag1Detrended = detrendedAcf[0]?.value ?? 0;
  const lag2Detrended = detrendedAcf[1]?.value ?? 0;

  // Periodicity & Seasonality
  const expectedSeasonalPeriod = getExpectedSeasonalPeriod(dataset.periodType, n);
  const periodogram = computePeriodogram(detrended);
  const hasMultiCycleCoverage =
    expectedSeasonalPeriod !== null && n >= expectedSeasonalPeriod * 2;

  let seasonalStrength = 0;
  let candidatePeriod: number | null = expectedSeasonalPeriod;
  const seasonalIndices: Array<{
    positionLabel: string;
    averageDeviation: number;
    indexRatio: number;
  }> = [];
  const peakSegments: string[] = [];

  const detrendedVar = variance(detrended);

  if (hasMultiCycleCoverage && expectedSeasonalPeriod) {
    const P = expectedSeasonalPeriod;
    const grouped: number[][] = Array.from({ length: P }, () => []);
    const groupedRaw: number[][] = Array.from({ length: P }, () => []);
    const posLabels: string[] = Array.from({ length: P }, (_, idx) => points[idx]?.label ?? `P${idx + 1}`);

    for (let i = 0; i < n; i++) {
      grouped[i % P].push(detrended[i]);
      groupedRaw[i % P].push(values[i]);
    }

    const seasonalMeans = grouped.map((g) => (g.length ? g.reduce((a, b) => a + b, 0) / g.length : 0));
    const residualsAfterSeason = detrended.map((d, i) => d - seasonalMeans[i % P]);
    const residVar = variance(residualsAfterSeason);

    const rawStrength = detrendedVar > 0 ? Math.max(0, 1 - residVar / detrendedVar) : 0;
    const acfAtSeason = detrendedAcf.find((item) => item.lag === P)?.value ?? 0;
    seasonalStrength = roundTo(Math.min(1, rawStrength * 0.75 + Math.max(0, acfAtSeason) * 0.35), 3);

    for (let p = 0; p < P; p++) {
      const avgVal = groupedRaw[p].reduce((a, b) => a + b, 0) / Math.max(1, groupedRaw[p].length);
      seasonalIndices.push({
        positionLabel: posLabels[p],
        averageDeviation: roundTo(seasonalMeans[p], 2),
        indexRatio: mean !== 0 ? roundTo(avgVal / mean, 3) : 1,
      });
    }

    const sortedByDev = [...seasonalIndices].sort((a, b) => Math.abs(b.averageDeviation) - Math.abs(a.averageDeviation));
    for (const top of sortedByDev.slice(0, 3)) {
      if (Math.abs(top.averageDeviation) > Math.sqrt(detrendedVar) * 0.5) {
        const sign = top.averageDeviation >= 0 ? 'pico' : 'valle';
        peakSegments.push(`${top.positionLabel} (${sign} ${top.averageDeviation >= 0 ? '+' : ''}${top.averageDeviation})`);
      }
    }
  } else {
    // Check best candidate integer period P in [3 .. floor(n/2)] via multi-cycle ANOVA
    let bestP: number | null = null;
    let bestMultiCycleStrength = 0;

    if (n >= 6) {
      const maxP = Math.min(12, Math.floor(n / 2));
      for (let p = 3; p <= maxP; p++) {
        const groups: number[][] = Array.from({ length: p }, () => []);
        for (let i = 0; i < n; i++) groups[i % p].push(detrended[i]);
        const groupMeans = groups.map((g) => g.reduce((a, b) => a + b, 0) / g.length);
        const res = detrended.map((d, i) => d - groupMeans[i % p]);
        const resVar = variance(res);
        const strength = detrendedVar > 0 ? Math.max(0, 1 - resVar / detrendedVar) : 0;
        const lagP = detrendedAcf.find((l) => l.lag === p)?.value ?? 0;
        // Penalize periods that only have 2 observations per bucket unless ACF supports them
        const combined = lagP > 0.25 ? strength * 0.65 + lagP * 0.35 : strength * 0.35;
        if (combined > bestMultiCycleStrength) {
          bestMultiCycleStrength = combined;
          bestP = p;
        }
      }
    }

    if (dataset.periodType === 'mes' && n >= 10 && n < 24) {
      // Single-year monthly data: inspect intra-year structured peaks (e.g. summer / Q4)
      const subAnnualScore = evaluateQuarterlySubAnnualStructure(detrended, values);
      const detStd = Math.sqrt(detrendedVar);
      // Look for calendar peaks (high positive detrended points)
      for (let i = 0; i < n; i++) {
        if (detStd > 0 && detrended[i] > detStd * 0.85) {
          peakSegments.push(`${points[i].label} (${values[i]})`);
        }
      }
      // Check if consecutive months form a strong seasonal cluster
      let clusteredScore = subAnnualScore;
      if (peakSegments.length >= 2 && lag1Detrended >= 0.25) {
        clusteredScore = Math.min(0.82, subAnnualScore + 0.12);
      }
      seasonalStrength = roundTo(Math.max(clusteredScore, bestMultiCycleStrength * 0.7), 3);
      candidatePeriod = expectedSeasonalPeriod;
    } else {
      seasonalStrength = roundTo(bestMultiCycleStrength, 3);
      candidatePeriod = bestP;
    }
  }

  // Cyclicality using centered MA (referenceOrder = 4 for quarterly/short, 5 for >=10)
  const referenceOrder: MovingAverageOrder =
    dataset.periodType === 'trimestre' ? 4 : n >= 10 ? 5 : 3;
  const referenceSeries = getMovingAverageSeriesView(maResult, 'pmc', referenceOrder);
  const fallbackSeries = getMovingAverageSeriesView(maResult, 'pmc', 3);

  const smoothDetrended: number[] = [];
  const smoothLabels: string[] = [];
  const residuals: Array<{ label: string; value: number; residual: number }> = [];

  for (let i = 0; i < n; i++) {
    const row = maResult.rows[i];
    const cmaVal = referenceSeries.rows[i].value ?? fallbackSeries.rows[i].value;
    if (cmaVal !== null) {
      smoothDetrended.push(cmaVal - row.trend);
      smoothLabels.push(row.label);
      residuals.push({
        label: row.label,
        value: row.value,
        residual: row.value - cmaVal,
      });
    }
  }

  const smoothVar = variance(smoothDetrended);
  const smoothRatio = detrendedVar > 0 && smoothDetrended.length >= 4 ? Math.min(1, smoothVar / detrendedVar) : 0;

  let zeroCrossings = 0;
  for (let i = 1; i < smoothDetrended.length; i++) {
    if (
      (smoothDetrended[i - 1] >= 0 && smoothDetrended[i] < 0) ||
      (smoothDetrended[i - 1] < 0 && smoothDetrended[i] >= 0)
    ) {
      zeroCrossings++;
    }
  }

  let turningPoints = 0;
  const swingSegments: string[] = [];
  for (let i = 1; i < smoothDetrended.length - 1; i++) {
    const prev = smoothDetrended[i] - smoothDetrended[i - 1];
    const next = smoothDetrended[i + 1] - smoothDetrended[i];
    if (prev * next < 0) {
      turningPoints++;
      const kind = prev > 0 ? 'cresta cíclica' : 'valle cíclico';
      swingSegments.push(`${smoothLabels[i]} (${kind})`);
    }
  }

  const averageHalfCycleLength =
    zeroCrossings > 0 ? roundTo(smoothDetrended.length / (zeroCrossings + 1), 1) : smoothDetrended.length >= 6 ? smoothDetrended.length : null;

  // Cyclicality requires smooth sustained multi-period waves NOT solely explained by fixed short seasonality
  let cyclicalStrength = 0;
  const isLongDurationWave =
    (dataset.periodType === 'mes' && (n >= 18 || (averageHalfCycleLength !== null && averageHalfCycleLength >= 5))) ||
    (dataset.periodType === 'trimestre' && (averageHalfCycleLength === null || averageHalfCycleLength >= 3)) ||
    (dataset.periodType === 'anio') ||
    (dataset.periodType !== 'mes' && n >= 10 && lag1Detrended >= 0.45);

  if (smoothDetrended.length >= 5) {
    const persistenceScore = Math.max(0, lag1Detrended) * 0.55 + Math.max(0, lag2Detrended) * 0.25;
    const rawCyc = smoothRatio * 0.55 + persistenceScore * 0.45;
    // If seasonalStrength already dominates strongly on multi-cycle fixed-period data (e.g. 24-month electricity),
    // dampen cyclicality unless smooth PMC_12/PMC_4 shows multi-year oscillation
    const seasonalDiscount = hasMultiCycleCoverage && seasonalStrength > 0.65 && lag1Detrended < 0.55 ? 0.55 : 1;
    const lengthMultiplier = isLongDurationWave ? 1 : 0.45;
    cyclicalStrength = roundTo(Math.min(1, rawCyc * seasonalDiscount * lengthMultiplier), 3);
  }

  // Irregularity / Random Noise
  const residValues = residuals.map((r) => r.residual);
  const residualVar = variance(residValues);
  const residualStdDev = roundTo(Math.sqrt(residualVar), 2);
  const residualVarianceRatio =
    detrendedVar > 0 && residValues.length >= 4 ? roundTo(Math.min(1, residualVar / detrendedVar), 3) : 0;

  // Turning points test on detrended series (high rapid zig-zag indicates white noise)
  let rawTurns = 0;
  for (let i = 1; i < n - 1; i++) {
    const d1 = detrended[i] - detrended[i - 1];
    const d2 = detrended[i + 1] - detrended[i];
    if (d1 * d2 < 0) rawTurns++;
  }
  const expectedTurns = (2 * Math.max(0, n - 2)) / 3;
  const varTurns = Math.max(1e-6, (16 * n - 29) / 90);
  const turningPointRandomnessZ =
    n >= 6 ? roundTo((rawTurns - expectedTurns) / Math.sqrt(varTurns), 2) : 0;

  const outlierPoints: Array<{ label: string; value: number; zScore: number }> = [];
  if (residualStdDev > 0) {
    for (const item of residuals) {
      const z = roundTo(item.residual / residualStdDev, 2);
      if (Math.abs(z) >= 1.55) {
        outlierPoints.push({
          label: item.label,
          value: item.value,
          zScore: z,
        });
      }
    }
  }

  // Randomness score combines high unexplained residual share, low structured correlation, and zig-zag density
  const unstructuredPenalty = 1 - Math.max(seasonalStrength, cyclicalStrength);
  const turnDensity = n > 2 ? rawTurns / (n - 2) : 0; // white noise ~ 0.67
  const irregularityScore = roundTo(
    Math.min(
      1,
      residualVarianceRatio * 0.55 +
        (lag1Detrended < 0 ? 0.25 : Math.max(0, 0.35 - lag1Detrended) * 0.5) +
        (turnDensity >= 0.55 ? 0.2 : 0) * Math.max(0.35, unstructuredPenalty),
    ),
    3,
  );

  // Build deterministic heuristic component diagnostics
  const estPresence = presenceFromScore(seasonalStrength, 0.56, 0.32, 0.16);
  const cycPresence = presenceFromScore(cyclicalStrength, 0.52, 0.30, 0.16);
  const alePresence = presenceFromScore(irregularityScore, 0.55, 0.32, 0.16);

  const estacionalDiag: ComponentDiagnostic = {
    component: 'estacional',
    presence: estPresence,
    observedSegments:
      peakSegments.length > 0
        ? peakSegments.slice(0, 4)
        : [`Sin picos periódicos repetitivos destacados (n=${n})`],
    justification: hasMultiCycleCoverage
      ? `Fuerza estacional de ${(seasonalStrength * 100).toFixed(0)}% sobre la serie sin tendencia (periodo P=${expectedSeasonalPeriod}, ACF en rezago ${expectedSeasonalPeriod} = ${detrendedAcf.find((l) => l.lag === expectedSeasonalPeriod)?.value ?? 0}).`
      : dataset.periodType === 'mes' && n < 24
        ? `Con ${n} meses (1 ciclo anual), la fuerza estacional intra-anual estimada es ${(seasonalStrength * 100).toFixed(0)}%. ${peakSegments.length > 0 ? `Destacan repuntes en ${peakSegments.slice(0, 3).join(', ')}.` : 'Se recomienda ampliar a ≥24 meses para confirmar repetitividad interanual.'}`
        : `Índice de periodicidad regular de ${(seasonalStrength * 100).toFixed(0)}% (pico espectral cercano a ${periodogram.peakPeriod ?? 'N/D'} periodos).`,
    score: seasonalStrength,
  };

  const ciclicoDiag: ComponentDiagnostic = {
    component: 'ciclico',
    presence: cycPresence,
    observedSegments:
      swingSegments.length > 0
        ? swingSegments.slice(0, 4)
        : direction !== 'estable'
          ? [`Tendencia ${direction} sostenida (${points[0]?.label} → ${points[n - 1]?.label}) sin ondas de reversión`]
          : ['Sin oscilaciones prolongadas multianuales'],
    justification:
      cyclicalStrength >= 0.30
        ? `El promedio móvil centrado ${formatPmcName(referenceOrder)} sin tendencia retiene ${(smoothRatio * 100).toFixed(0)}% de la varianza con autocorrelación lag-1=${lag1Detrended} y semiondas de ~${averageHalfCycleLength ?? 'N/D'} periodos.`
        : `Baja persistencia ondulatoria multianual (fuerza cíclica ${(cyclicalStrength * 100).toFixed(0)}%, ACF lag-1 sin tendencia = ${lag1Detrended}). ${n <= 12 && dataset.periodType === 'mes' ? 'Además, 12 meses cubren solo un año, insuficientes para ondas cíclicas >1 año.' : ''}`,
    score: cyclicalStrength,
  };

  const aleatorioDiag: ComponentDiagnostic = {
    component: 'aleatorio',
    presence: alePresence,
    observedSegments:
      outlierPoints.length > 0
        ? outlierPoints.slice(0, 4).map((o) => `${o.label} (z=${o.zScore >= 0 ? '+' : ''}${o.zScore})`)
        : [`Desviación residual σ=${residualStdDev} en el tramo central`],
    justification: `Los residuales frente al ${formatPmcName(referenceOrder)} explican ${(residualVarianceRatio * 100).toFixed(0)}% de la varianza sin tendencia (σ_res=${residualStdDev}, Z de puntos de giro=${turningPointRandomnessZ}).`,
    score: irregularityScore,
  };

  // Determine predominant component
  const candidates: Array<{ key: 'estacional' | 'ciclico' | 'aleatorio'; score: number }> = [
    { key: 'estacional', score: seasonalStrength },
    { key: 'ciclico', score: cyclicalStrength },
    { key: 'aleatorio', score: irregularityScore },
  ];
  const ranked = [...candidates].sort((a, b) => b.score - a.score);

  const predominant: PatternDiagnosis['predominant'] =
    ranked[0].score - ranked[1].score < 0.08 && ranked[1].score >= 0.32 ? 'mixto' : ranked[0].key;

  const executiveSummary = `Componente predominante estimado: ${predominant.toUpperCase()}. Tendencia ${direction} (R²=${roundTo(rSquared, 2)}, variación ${percentChange >= 0 ? '+' : ''}${roundTo(percentChange, 1)}%).`;

  return {
    count: n,
    min: { label: points[minIdx]?.label ?? '—', value: values[minIdx] ?? 0 },
    max: { label: points[maxIdx]?.label ?? '—', value: values[maxIdx] ?? 0 },
    mean: roundTo(mean, 2),
    stdDev: roundTo(stdDev, 2),
    cv: roundTo(cv, 3),
    trend: {
      intercept: roundTo(intercept, 3),
      slope: roundTo(slope, 3),
      rSquared: roundTo(rSquared, 3),
      direction,
      percentChange: roundTo(percentChange, 2),
    },
    autocorrelation: {
      lag1Raw,
      lag1Detrended,
      lag2Detrended,
      lags: detrendedAcf,
    },
    periodicity: {
      expectedSeasonalPeriod,
      candidatePeriod,
      seasonalStrength,
      periodogramPeakPeriod: periodogram.peakPeriod,
      periodogramStrength: periodogram.strength,
      hasMultiCycleCoverage,
      seasonalIndices,
      peakSegments,
    },
    cyclicality: {
      referenceOrder,
      cyclicalStrength,
      turningPoints,
      zeroCrossings,
      averageHalfCycleLength,
      swingSegments,
    },
    irregularity: {
      residualStdDev,
      residualVarianceRatio,
      turningPointRandomnessZ,
      outlierPoints,
    },
    heuristicDiagnosis: {
      predominant,
      executiveSummary,
      estacional: estacionalDiag,
      ciclico: ciclicoDiag,
      aleatorio: aleatorioDiag,
      source: 'local',
    },
  };
}
