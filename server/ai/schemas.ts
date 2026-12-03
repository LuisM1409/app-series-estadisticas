import { z } from 'zod';

export const PeriodTypeSchema = z.enum(['mes', 'trimestre', 'semana', 'dia', 'anio', 'periodo']);

export const ParseRequestSchema = z.object({
  prompt: z
    .string({ required_error: 'El enunciado es obligatorio.' })
    .trim()
    .min(8, 'Escribe o pega un enunciado con al menos 8 caracteres y datos numéricos.')
    .max(8000, 'El enunciado excede el límite de 8000 caracteres.'),
});

export const TimeSeriesPointSchema = z.object({
  label: z.string().trim().min(1, 'Cada periodo debe tener una etiqueta.'),
  value: z.number().finite('Cada valor numérico debe ser finito.'),
});

export const ParsedSeriesAiSchema = z
  .object({
    status: z.enum(['ok', 'insufficient_data', 'ambiguous']),
    title: z.string().trim().default(''),
    unit: z.string().trim().default('unidades'),
    periodType: PeriodTypeSchema.default('periodo'),
    points: z.array(TimeSeriesPointSchema).default([]),
    warnings: z.array(z.string().trim()).default([]),
    errorReason: z.string().trim().nullable().optional(),
    clarifyingQuestions: z.array(z.string().trim()).default([]),
  })
  .superRefine((data, ctx) => {
    if (data.status === 'ok') {
      if (!data.title) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['title'],
          message: 'El modelo devolvió status "ok" sin título del análisis.',
        });
      }
      if (data.points.length < 3) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['points'],
          message: 'Se requieren al menos 3 observaciones numéricas para calcular promedios móviles.',
        });
      }
    } else if (!data.errorReason) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['errorReason'],
        message: 'Se esperaba errorReason cuando el enunciado es ambiguo o incompleto.',
      });
    }
  });

export type ParsedSeriesAiResult = z.infer<typeof ParsedSeriesAiSchema>;

export const PresenceLevelSchema = z.enum(['Alto', 'Moderado', 'Bajo', 'No evidente']);

export const ComponentDiagnosisAiSchema = z.object({
  presence: PresenceLevelSchema,
  observedSegments: z
    .array(z.string().trim().min(1))
    .min(1, 'Debe indicar al menos un tramo o punto observado.')
    .max(5),
  justification: z
    .string()
    .trim()
    .min(12, 'La justificación debe explicar brevemente los indicadores observados.'),
});

export const AiDiagnosisResponseSchema = z.object({
  predominant: z.enum(['estacional', 'ciclico', 'aleatorio', 'mixto']),
  executiveSummary: z.string().trim().min(15).max(800),
  estacional: ComponentDiagnosisAiSchema,
  ciclico: ComponentDiagnosisAiSchema,
  aleatorio: ComponentDiagnosisAiSchema,
});

export type AiDiagnosisResponse = z.infer<typeof AiDiagnosisResponseSchema>;

export const DiagnoseRequestSchema = z.object({
  dataset: z.object({
    title: z.string().trim().min(1).max(200),
    unit: z.string().trim().min(1).max(60),
    periodType: PeriodTypeSchema,
    points: z.array(TimeSeriesPointSchema).min(3).max(240),
  }),
  statistics: z.object({
    count: z.number(),
    mean: z.number(),
    stdDev: z.number(),
    cv: z.number(),
    trend: z.object({
      slope: z.number(),
      rSquared: z.number(),
      direction: z.enum(['ascendente', 'descendente', 'estable']),
      percentChange: z.number(),
    }),
    autocorrelation: z.object({
      lag1Raw: z.number(),
      lag1Detrended: z.number(),
      lag2Detrended: z.number(),
      lags: z.array(z.object({ lag: z.number(), value: z.number() })),
    }),
    periodicity: z.object({
      expectedSeasonalPeriod: z.number().nullable(),
      candidatePeriod: z.number().nullable(),
      seasonalStrength: z.number(),
      periodogramPeakPeriod: z.number().nullable(),
      periodogramStrength: z.number(),
      hasMultiCycleCoverage: z.boolean(),
      peakSegments: z.array(z.string()),
    }),
    cyclicality: z.object({
      referenceOrder: z.number(),
      cyclicalStrength: z.number(),
      turningPoints: z.number(),
      zeroCrossings: z.number(),
      averageHalfCycleLength: z.number().nullable(),
      swingSegments: z.array(z.string()),
    }),
    irregularity: z.object({
      residualStdDev: z.number(),
      residualVarianceRatio: z.number(),
      turningPointRandomnessZ: z.number(),
      outlierPoints: z.array(
        z.object({
          label: z.string(),
          value: z.number(),
          zScore: z.number(),
        }),
      ),
    }),
  }),
});

/**
 * Extracts raw JSON from a model response that might wrap JSON inside markdown fences.
 */
export function extractJsonFromText(rawText: string): unknown {
  const trimmed = rawText.trim();
  const fencedMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;

  try {
    return JSON.parse(candidate);
  } catch {
    const firstBrace = candidate.indexOf('{');
    const lastBrace = candidate.lastIndexOf('}');
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      return JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
    }
    throw new Error('La respuesta de la IA no contiene un objeto JSON válido.');
  }
}

export const PARSE_JSON_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['status', 'title', 'unit', 'periodType', 'points', 'warnings', 'errorReason', 'clarifyingQuestions'],
  properties: {
    status: { type: 'string', enum: ['ok', 'insufficient_data', 'ambiguous'] },
    title: { type: 'string' },
    unit: { type: 'string' },
    periodType: { type: 'string', enum: ['mes', 'trimestre', 'semana', 'dia', 'anio', 'periodo'] },
    points: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['label', 'value'],
        properties: {
          label: { type: 'string' },
          value: { type: 'number' },
        },
      },
    },
    warnings: { type: 'array', items: { type: 'string' } },
    errorReason: { type: ['string', 'null'] },
    clarifyingQuestions: { type: 'array', items: { type: 'string' } },
  },
} as const;

export const DIAGNOSIS_JSON_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['predominant', 'executiveSummary', 'estacional', 'ciclico', 'aleatorio'],
  properties: {
    predominant: { type: 'string', enum: ['estacional', 'ciclico', 'aleatorio', 'mixto'] },
    executiveSummary: { type: 'string' },
    estacional: {
      type: 'object',
      additionalProperties: false,
      required: ['presence', 'observedSegments', 'justification'],
      properties: {
        presence: { type: 'string', enum: ['Alto', 'Moderado', 'Bajo', 'No evidente'] },
        observedSegments: { type: 'array', items: { type: 'string' } },
        justification: { type: 'string' },
      },
    },
    ciclico: {
      type: 'object',
      additionalProperties: false,
      required: ['presence', 'observedSegments', 'justification'],
      properties: {
        presence: { type: 'string', enum: ['Alto', 'Moderado', 'Bajo', 'No evidente'] },
        observedSegments: { type: 'array', items: { type: 'string' } },
        justification: { type: 'string' },
      },
    },
    aleatorio: {
      type: 'object',
      additionalProperties: false,
      required: ['presence', 'observedSegments', 'justification'],
      properties: {
        presence: { type: 'string', enum: ['Alto', 'Moderado', 'Bajo', 'No evidente'] },
        observedSegments: { type: 'array', items: { type: 'string' } },
        justification: { type: 'string' },
      },
    },
  },
} as const;
