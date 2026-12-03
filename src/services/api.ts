import { PatternDiagnosis, SeriesStatistics, TimeSeriesDataset } from '../engine/types.ts';

export interface HealthResponse {
  ok: boolean;
  aiConfigured: boolean;
  provider: string;
  model: string;
}

export class ApiRequestError extends Error {
  code: string;
  status: number;
  clarifyingQuestions: string[];
  details: string[];

  constructor(
    message: string,
    options: {
      code?: string;
      status?: number;
      clarifyingQuestions?: string[];
      details?: string[];
    } = {},
  ) {
    super(message);
    this.name = 'ApiRequestError';
    this.code = options.code ?? 'API_ERROR';
    this.status = options.status ?? 500;
    this.clarifyingQuestions = options.clarifyingQuestions ?? [];
    this.details = options.details ?? [];
  }
}

async function parseErrorResponse(response: Response): Promise<ApiRequestError> {
  try {
    const body = (await response.json()) as {
      error?: string;
      code?: string;
      clarifyingQuestions?: string[];
      details?: string[];
    };
    return new ApiRequestError(body.error ?? `Error HTTP ${response.status}`, {
      code: body.code,
      status: response.status,
      clarifyingQuestions: body.clarifyingQuestions,
      details: body.details,
    });
  } catch {
    return new ApiRequestError(`Error de red o respuesta inválida (${response.status}).`, {
      status: response.status,
    });
  }
}

export async function fetchApiHealth(): Promise<HealthResponse> {
  const response = await fetch('/api/health');
  if (!response.ok) {
    throw await parseErrorResponse(response);
  }
  return (await response.json()) as HealthResponse;
}

export async function parsePromptWithAi(prompt: string): Promise<{
  dataset: TimeSeriesDataset;
  providerLabel: string;
}> {
  const response = await fetch('/api/analyze/parse', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt }),
  });

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  const data = (await response.json()) as {
    dataset: TimeSeriesDataset;
    meta?: { provider: string; model: string };
  };

  return {
    dataset: data.dataset,
    providerLabel: data.meta ? `${data.meta.provider} · ${data.meta.model}` : 'IA',
  };
}

export async function classifySeriesWithAi(
  dataset: TimeSeriesDataset,
  statistics: SeriesStatistics,
): Promise<PatternDiagnosis> {
  const response = await fetch('/api/analyze/classify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      dataset: {
        title: dataset.title,
        unit: dataset.unit,
        periodType: dataset.periodType,
        points: dataset.points.map((p) => ({ label: p.label, value: p.value })),
      },
      statistics: {
        count: statistics.count,
        mean: statistics.mean,
        stdDev: statistics.stdDev,
        cv: statistics.cv,
        trend: {
          slope: statistics.trend.slope,
          rSquared: statistics.trend.rSquared,
          direction: statistics.trend.direction,
          percentChange: statistics.trend.percentChange,
        },
        autocorrelation: statistics.autocorrelation,
        periodicity: {
          expectedSeasonalPeriod: statistics.periodicity.expectedSeasonalPeriod,
          candidatePeriod: statistics.periodicity.candidatePeriod,
          seasonalStrength: statistics.periodicity.seasonalStrength,
          periodogramPeakPeriod: statistics.periodicity.periodogramPeakPeriod,
          periodogramStrength: statistics.periodicity.periodogramStrength,
          hasMultiCycleCoverage: statistics.periodicity.hasMultiCycleCoverage,
          peakSegments: statistics.periodicity.peakSegments,
        },
        cyclicality: statistics.cyclicality,
        irregularity: statistics.irregularity,
      },
    }),
  });

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  const payload = (await response.json()) as {
    diagnosis: {
      predominant: PatternDiagnosis['predominant'];
      executiveSummary: string;
      estacional: { presence: PatternDiagnosis['estacional']['presence']; observedSegments: string[]; justification: string };
      ciclico: { presence: PatternDiagnosis['ciclico']['presence']; observedSegments: string[]; justification: string };
      aleatorio: { presence: PatternDiagnosis['aleatorio']['presence']; observedSegments: string[]; justification: string };
    };
    meta?: { provider: string; model: string };
  };

  return {
    predominant: payload.diagnosis.predominant,
    executiveSummary: payload.diagnosis.executiveSummary,
    estacional: {
      component: 'estacional',
      ...payload.diagnosis.estacional,
      score: statistics.heuristicDiagnosis.estacional.score,
    },
    ciclico: {
      component: 'ciclico',
      ...payload.diagnosis.ciclico,
      score: statistics.heuristicDiagnosis.ciclico.score,
    },
    aleatorio: {
      component: 'aleatorio',
      ...payload.diagnosis.aleatorio,
      score: statistics.heuristicDiagnosis.aleatorio.score,
    },
    source: 'ai',
    providerLabel: payload.meta ? `${payload.meta.provider} · ${payload.meta.model}` : 'IA',
  };
}
