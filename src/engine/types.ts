export type PeriodType = 'mes' | 'trimestre' | 'semana' | 'dia' | 'anio' | 'periodo';

export type MovingAverageOrder = 3 | 4 | 5 | 6;

export const MOVING_AVERAGE_ORDERS: MovingAverageOrder[] = [3, 4, 5, 6];

export interface TimeSeriesPoint {
  id: string;
  label: string;
  value: number;
}

export interface TimeSeriesDataset {
  title: string;
  unit: string;
  periodType: PeriodType;
  points: TimeSeriesPoint[];
  warnings?: string[];
}

export interface MovingAverageTableRow {
  index: number;
  periodNumber: number;
  label: string;
  value: number;
  /** Simple Moving Average aligned at the end of the k-period window (index >= k - 1). */
  smaEnd: Record<MovingAverageOrder, number | null>;
  /** 1-step-ahead forecast placed on target period t (index >= k): average of t-k .. t-1. */
  smaForecast: Record<MovingAverageOrder, number | null>;
  /** Centered Moving Average aligned at the center of the k-period window. Even orders use one simple k-period window without double averaging. */
  cma: Record<MovingAverageOrder, number | null>;
  /** OLS linear trend value at index. */
  trend: number;
  /** Detrended series (value - trend). */
  detrended: number;
}

export interface IntermediateEvenAverage {
  startIndex: number;
  endIndex: number;
  spanLabel: string;
  /** 1-based table row where the single k-period average is displayed. */
  centerPosition: number;
  value: number;
}

export interface ErrorMetrics {
  order: MovingAverageOrder;
  sampleCount: number;
  mad: number | null;
  mse: number | null;
  mape: number | null;
  /** Forecast for period n+1 using the last k observations. */
  nextForecast: number | null;
}

export interface MovingAverageResult {
  rows: MovingAverageTableRow[];
  /** Simple even-order windows retained for inspection; each value is mirrored into rows.cma. */
  intermediateEvenMAs: Record<4 | 6, IntermediateEvenAverage[]>;
  accuracy: Record<MovingAverageOrder, ErrorMetrics>;
  nextForecastLabel: string;
}

export type MovingAverageSeriesMode = 'pms' | 'pmc';

export interface MovingAverageSeriesRow {
  index: number;
  periodNumber: number;
  label: string;
  value: number | null;
}

export interface MovingAverageSeriesView {
  mode: MovingAverageSeriesMode;
  order: MovingAverageOrder;
  rows: MovingAverageSeriesRow[];
  valueCount: number;
  firstValueIndex: number | null;
  lastValueIndex: number | null;
}

export type PresenceLevel = 'Alto' | 'Moderado' | 'Bajo' | 'No evidente';

export interface ComponentDiagnostic {
  component: 'estacional' | 'ciclico' | 'aleatorio';
  presence: PresenceLevel;
  observedSegments: string[];
  justification: string;
  score: number;
}

export interface PatternDiagnosis {
  predominant: 'estacional' | 'ciclico' | 'aleatorio' | 'mixto';
  executiveSummary: string;
  estacional: ComponentDiagnostic;
  ciclico: ComponentDiagnostic;
  aleatorio: ComponentDiagnostic;
  source: 'ai' | 'local';
  providerLabel?: string;
}

export type SeriesPatternLabel = 'Cíclico' | 'Estacional' | 'Aleatorio';

export interface SeriesPatternClassification {
  component: ComponentDiagnostic['component'];
  label: SeriesPatternLabel;
  score: number;
}

export interface SeriesStatistics {
  count: number;
  min: { label: string; value: number };
  max: { label: string; value: number };
  mean: number;
  stdDev: number;
  cv: number;
  trend: {
    intercept: number;
    slope: number;
    rSquared: number;
    direction: 'ascendente' | 'descendente' | 'estable';
    percentChange: number;
  };
  autocorrelation: {
    lag1Raw: number;
    lag1Detrended: number;
    lag2Detrended: number;
    lags: Array<{ lag: number; value: number }>;
  };
  periodicity: {
    expectedSeasonalPeriod: number | null;
    candidatePeriod: number | null;
    seasonalStrength: number;
    periodogramPeakPeriod: number | null;
    periodogramStrength: number;
    hasMultiCycleCoverage: boolean;
    seasonalIndices: Array<{
      positionLabel: string;
      averageDeviation: number;
      indexRatio: number;
    }>;
    peakSegments: string[];
  };
  cyclicality: {
    referenceOrder: MovingAverageOrder;
    cyclicalStrength: number;
    turningPoints: number;
    zeroCrossings: number;
    averageHalfCycleLength: number | null;
    swingSegments: string[];
  };
  irregularity: {
    residualStdDev: number;
    residualVarianceRatio: number;
    turningPointRandomnessZ: number;
    outlierPoints: Array<{ label: string; value: number; zScore: number }>;
  };
  heuristicDiagnosis: PatternDiagnosis;
}

export interface ExamplePreset {
  id: string;
  shortLabel: string;
  badge: string;
  prompt: string;
  dataset: TimeSeriesDataset;
}
