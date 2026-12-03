import { PatternDiagnosis, SeriesStatistics, TimeSeriesDataset } from '../engine/types.ts';

const DEFAULT_API_BASE_URL = 'https://app-series-estadisticas.onrender.com';

export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL?.trim() || DEFAULT_API_BASE_URL
).replace(/\/+$/, '');

export const API_REQUEST_TIMEOUT_MS = 60_000;
export const SERVER_WAKE_MESSAGE =
  'El servidor gratuito está despertando, espera unos segundos...';

function buildApiUrl(path: string): string {
  return `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}

async function fetchFromBackend(path: string, init?: RequestInit): Promise<Response> {
  const controller = new AbortController();
  let timedOut = false;
  const timeoutId = globalThis.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, API_REQUEST_TIMEOUT_MS);

  try {
    return await fetch(buildApiUrl(path), {
      ...init,
      signal: controller.signal,
    });
  } catch (error) {
    if (timedOut || controller.signal.aborted) {
      throw new ApiRequestError(
        `${SERVER_WAKE_MESSAGE} El servidor superó ${API_REQUEST_TIMEOUT_MS / 1000} segundos sin responder; vuelve a intentarlo o usa la entrada manual.`,
        { code: 'SERVER_TIMEOUT', status: 504 },
      );
    }
    const message = error instanceof Error ? error.message : 'Error desconocido de red.';
    throw new ApiRequestError(
      `No se pudo conectar con el servidor en la nube. Revisa tu conexión a internet e inténtalo de nuevo. (${message})`,
      { code: 'NETWORK_ERROR', status: 0 },
    );
  } finally {
    globalThis.clearTimeout(timeoutId);
  }
}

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
  const response = await fetchFromBackend('/api/health');
  if (!response.ok) {
    throw await parseErrorResponse(response);
  }
  return (await response.json()) as HealthResponse;
}

export async function parsePromptWithAi(prompt: string): Promise<{
  dataset: TimeSeriesDataset;
  providerLabel: string;
}> {
  const response = await fetchFromBackend('/api/analyze/parse', {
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
  const response = await fetchFromBackend('/api/analyze/classify', {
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
