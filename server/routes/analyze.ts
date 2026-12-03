import { Router } from 'express';
import {
  AiConfigError,
  AiCompletionClient,
  AiUpstreamError,
} from '../ai/provider.ts';
import {
  buildDiagnosisSystemPrompt,
  buildDiagnosisUserPayload,
  buildParseSystemPrompt,
} from '../ai/prompts.ts';
import {
  AiDiagnosisResponseSchema,
  DiagnoseRequestSchema,
  ParseRequestSchema,
  ParsedSeriesAiSchema,
} from '../ai/schemas.ts';

export function createAnalyzeRouter(aiClient: AiCompletionClient): Router {
  const router = Router();

  router.get('/health', (_req, res) => {
    const status = aiClient.getStatus();
    res.json({
      ok: true,
      aiConfigured: status.configured,
      provider: status.provider,
      model: status.model,
    });
  });

  router.post('/analyze/parse', async (req, res) => {
    const parsedBody = ParseRequestSchema.safeParse(req.body);
    if (!parsedBody.success) {
      res.status(400).json({
        error: parsedBody.error.issues[0]?.message ?? 'Solicitud inválida.',
        code: 'INVALID_REQUEST',
      });
      return;
    }

    try {
      const completion = await aiClient.completeJson({
        systemPrompt: buildParseSystemPrompt(),
        userPrompt: parsedBody.data.prompt,
        schemaKind: 'parse',
      });

      const validated = ParsedSeriesAiSchema.safeParse(completion.data);
      if (!validated.success) {
        res.status(502).json({
          error: 'La respuesta del modelo de IA no cumplió con el esquema JSON estricto esperado.',
          code: 'SCHEMA_VALIDATION_FAILED',
          details: validated.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
        });
        return;
      }

      if (validated.data.status !== 'ok') {
        res.status(422).json({
          error:
            validated.data.errorReason ??
            'El enunciado tiene datos incompletos o ambiguos para construir la serie temporal.',
          code: validated.data.status === 'ambiguous' ? 'AMBIGUOUS_INPUT' : 'INSUFFICIENT_DATA',
          clarifyingQuestions: validated.data.clarifyingQuestions,
          warnings: validated.data.warnings,
        });
        return;
      }

      res.json({
        dataset: {
          title: validated.data.title,
          unit: validated.data.unit,
          periodType: validated.data.periodType,
          points: validated.data.points.map((p, idx) => ({
            id: `ai-${Date.now()}-${idx}`,
            label: p.label,
            value: p.value,
          })),
          warnings: validated.data.warnings,
        },
        meta: {
          provider: completion.provider,
          model: completion.model,
        },
      });
    } catch (error) {
      if (error instanceof AiConfigError) {
        res.status(503).json({ error: error.message, code: 'AI_NOT_CONFIGURED' });
        return;
      }
      if (error instanceof AiUpstreamError) {
        res.status(502).json({ error: error.message, code: 'AI_UPSTREAM_ERROR' });
        return;
      }
      const message = error instanceof Error ? error.message : 'Error inesperado al parsear el enunciado.';
      res.status(500).json({ error: message, code: 'INTERNAL_ERROR' });
    }
  });

  router.post('/analyze/classify', async (req, res) => {
    const parsedBody = DiagnoseRequestSchema.safeParse(req.body);
    if (!parsedBody.success) {
      res.status(400).json({
        error: 'Métricas o serie inválidas para el diagnóstico IA.',
        code: 'INVALID_REQUEST',
        details: parsedBody.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
      });
      return;
    }

    try {
      const completion = await aiClient.completeJson({
        systemPrompt: buildDiagnosisSystemPrompt(),
        userPrompt: buildDiagnosisUserPayload(parsedBody.data),
        schemaKind: 'diagnosis',
      });

      const validated = AiDiagnosisResponseSchema.safeParse(completion.data);
      if (!validated.success) {
        res.status(502).json({
          error: 'El diagnóstico de la IA no cumplió con el esquema JSON estricto esperado.',
          code: 'SCHEMA_VALIDATION_FAILED',
          details: validated.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
        });
        return;
      }

      res.json({
        diagnosis: validated.data,
        meta: {
          provider: completion.provider,
          model: completion.model,
        },
      });
    } catch (error) {
      if (error instanceof AiConfigError) {
        res.status(503).json({ error: error.message, code: 'AI_NOT_CONFIGURED' });
        return;
      }
      if (error instanceof AiUpstreamError) {
        res.status(502).json({ error: error.message, code: 'AI_UPSTREAM_ERROR' });
        return;
      }
      const message = error instanceof Error ? error.message : 'Error inesperado al clasificar la serie.';
      res.status(500).json({ error: message, code: 'INTERNAL_ERROR' });
    }
  });

  return router;
}
