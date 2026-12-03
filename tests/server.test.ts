import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../server/app.ts';
import { AiCompletionClient, AiConfigError, EnvAiCompletionClient, resolveProviderConfig } from '../server/ai/provider.ts';
import { extractJsonFromText } from '../server/ai/schemas.ts';

function makeMockClient(handler: AiCompletionClient['completeJson']): AiCompletionClient {
  return {
    getStatus: () => ({ configured: true, provider: 'gemini', model: 'gemini-2.5-flash' }),
    completeJson: handler,
  };
}

describe('Backend Proxy & Validación Estricta de Esquemas IA', () => {
  it('reporta /api/health sin exponer ninguna clave privada', async () => {
    const client = new EnvAiCompletionClient({ DEEPSEEK_API_KEY: 'sk-secret-value-never-leak' });
    const app = createApp(client);
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      ok: true,
      aiConfigured: true,
      provider: 'deepseek',
      model: 'deepseek-chat',
    });
    expect(JSON.stringify(res.body)).not.toContain('sk-secret-value');
  });

  it('resuelve prioridad de proveedores correctamente desde variables de entorno', () => {
    expect(resolveProviderConfig({ GEMINI_API_KEY: 'g-1', DEEPSEEK_API_KEY: 'd-1' }).provider).toBe('gemini');
    expect(resolveProviderConfig({ AI_PROVIDER: 'deepseek', GEMINI_API_KEY: 'g-1', DEEPSEEK_API_KEY: 'd-1' }).provider).toBe('deepseek');
    expect(resolveProviderConfig({}).provider).toBe('none');
  });

  it('extrae JSON incluso cuando viene envuelto en bloques markdown', () => {
    const parsed = extractJsonFromText('```json\n{"status":"ok","title":"Ventas"}\n```');
    expect(parsed).toEqual({ status: 'ok', title: 'Ventas' });
  });

  it('parsea correctamente un enunciado válido a JSON estricto', async () => {
    const app = createApp(
      makeMockClient(async () => ({
        provider: 'gemini',
        model: 'gemini-2.5-flash',
        data: {
          status: 'ok',
          title: 'Ventas mensuales de monitores',
          unit: 'unidades',
          periodType: 'mes',
          points: [
            { label: 'Ene', value: 145 },
            { label: 'Feb', value: 132 },
            { label: 'Mar', value: 158 },
            { label: 'Abr', value: 164 },
          ],
          warnings: [],
          errorReason: null,
          clarifyingQuestions: [],
        },
      })),
    );

    const res = await request(app).post('/api/analyze/parse').send({
      prompt: 'Ventas de monitores: Ene 145, Feb 132, Mar 158, Abr 164 unidades.',
    });

    expect(res.status).toBe(200);
    expect(res.body.dataset.title).toBe('Ventas mensuales de monitores');
    expect(res.body.dataset.points).toHaveLength(4);
    expect(res.body.meta.provider).toBe('gemini');
  });

  it('devuelve 422 cuando faltan datos o hay ambigüedades detectadas por la IA', async () => {
    const app = createApp(
      makeMockClient(async () => ({
        provider: 'gemini',
        model: 'gemini-2.5-flash',
        data: {
          status: 'insufficient_data',
          title: '',
          unit: 'unidades',
          periodType: 'mes',
          points: [],
          warnings: [],
          errorReason: 'Falta el valor numérico correspondiente al mes de febrero.',
          clarifyingQuestions: ['¿Cuál fue la cantidad vendida en febrero?'],
        },
      })),
    );

    const res = await request(app).post('/api/analyze/parse').send({
      prompt: 'Enero 120 unidades, febrero sin registro, marzo 140 unidades.',
    });

    expect(res.status).toBe(422);
    expect(res.body.code).toBe('INSUFFICIENT_DATA');
    expect(res.body.clarifyingQuestions).toHaveLength(1);
  });

  it('devuelve 502 si la IA rompe el esquema Zod estricto', async () => {
    const app = createApp(
      makeMockClient(async () => ({
        provider: 'openai',
        model: 'gpt-4o-mini',
        data: {
          status: 'ok',
          title: 'Incompleto',
          unit: 'u',
          periodType: 'mes',
          points: [{ label: 'Ene', value: 10 }], // < 3 puntos
          warnings: [],
          errorReason: null,
          clarifyingQuestions: [],
        },
      })),
    );

    const res = await request(app).post('/api/analyze/parse').send({
      prompt: 'Serie con muy pocos datos: Enero 10.',
    });

    expect(res.status).toBe(502);
    expect(res.body.code).toBe('SCHEMA_VALIDATION_FAILED');
  });

  it('devuelve 503 cuando no hay API key configurada', async () => {
    const app = createApp(
      makeMockClient(async () => {
        throw new AiConfigError('No hay API key configurada.');
      }),
    );

    const res = await request(app).post('/api/analyze/parse').send({
      prompt: 'Ventas de enero 100, febrero 120, marzo 140.',
    });

    expect(res.status).toBe(503);
    expect(res.body.code).toBe('AI_NOT_CONFIGURED');
  });

  it('clasifica componentes estadísticos validando esquema estricto en /api/analyze/classify', async () => {
    const app = createApp(
      makeMockClient(async () => ({
        provider: 'deepseek',
        model: 'deepseek-chat',
        data: {
          predominant: 'estacional',
          executiveSummary:
            'La serie muestra estacionalidad marcada en verano y cierre de año sobre una tendencia creciente.',
          estacional: {
            presence: 'Alto',
            observedSegments: ['Jun–Jul (218–232)', 'Nov–Dic (294–345)'],
            justification: 'Fuerza estacional elevada con picos consistentes en Q2 y Q4.',
          },
          ciclico: {
            presence: 'No evidente',
            observedSegments: ['Ene–Dic (1 solo ciclo anual)'],
            justification: 'Un horizonte de 12 meses no permite confirmar ondas superiores a un año.',
          },
          aleatorio: {
            presence: 'Bajo',
            observedSegments: ['Ago–Sep (198–186)'],
            justification: 'Variación residual reducida respecto al PMC(5).',
          },
        },
      })),
    );

    const res = await request(app)
      .post('/api/analyze/classify')
      .send({
        dataset: {
          title: 'Monitores gamer',
          unit: 'unidades',
          periodType: 'mes',
          points: [
            { label: 'Ene', value: 145 },
            { label: 'Feb', value: 132 },
            { label: 'Mar', value: 158 },
          ],
        },
        statistics: {
          count: 3,
          mean: 145,
          stdDev: 10.6,
          cv: 0.073,
          trend: { slope: 6.5, rSquared: 0.25, direction: 'ascendente', percentChange: 9.4 },
          autocorrelation: { lag1Raw: -0.2, lag1Detrended: -0.4, lag2Detrended: 0.1, lags: [{ lag: 1, value: -0.4 }] },
          periodicity: {
            expectedSeasonalPeriod: 12,
            candidatePeriod: 12,
            seasonalStrength: 0.62,
            periodogramPeakPeriod: 3,
            periodogramStrength: 0.5,
            hasMultiCycleCoverage: false,
            peakSegments: ['Mar (158)'],
          },
          cyclicality: {
            referenceOrder: 3,
            cyclicalStrength: 0.1,
            turningPoints: 1,
            zeroCrossings: 1,
            averageHalfCycleLength: 1.5,
            swingSegments: [],
          },
          irregularity: {
            residualStdDev: 5.2,
            residualVarianceRatio: 0.21,
            turningPointRandomnessZ: 0.1,
            outlierPoints: [],
          },
        },
      });

    expect(res.status).toBe(200);
    expect(res.body.diagnosis.predominant).toBe('estacional');
    expect(res.body.diagnosis.estacional.presence).toBe('Alto');
  });
});
