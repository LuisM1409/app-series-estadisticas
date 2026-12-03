import type { DiagnoseRequestSchema } from './schemas.ts';
import type { z } from 'zod';

export function buildParseSystemPrompt(): string {
  return `Eres un extractor experto de series de tiempo estadísticas en español.
Tu única tarea es leer el enunciado del usuario y devolver EXCLUSIVAMENTE un objeto JSON válido que cumpla este contrato exacto:

{
  "status": "ok" | "insufficient_data" | "ambiguous",
  "title": string,
  "unit": string,
  "periodType": "mes" | "trimestre" | "semana" | "dia" | "anio" | "periodo",
  "points": [{ "label": string, "value": number }],
  "warnings": string[],
  "errorReason": string | null,
  "clarifyingQuestions": string[]
}

Reglas estrictas:
1. NUNCA inventes, interpoles ni completes datos numéricos faltantes.
2. Si falta un valor para un periodo mencionado (ej. "enero 120, febrero ?, marzo 140"), si hay menos de 3 puntos numéricos, o si el texto no contiene datos cuantitativos ordenables en el tiempo, devuelve status="insufficient_data", points=[], explica claramente qué falta en "errorReason" y sugiere cómo corregirlo en "clarifyingQuestions".
3. Si el enunciado contiene dos series mezcladas sin aclarar cuál analizar, o valores con unidades contradictorias/ambiguas que impiden armar una única serie coherente, devuelve status="ambiguous", explica la ambigüedad en "errorReason" y formula preguntas en "clarifyingQuestions".
4. Cuando los datos estén completos (status="ok"):
   - Conserva el orden cronológico original.
   - Usa etiquetas breves y claras en "label" (ej. "Ene", "Feb", "Q1-24", "Día 1", "2020").
   - Convierte correctamente números con comas/espacios o escalas explícitas manteniendo coherencia en "unit" (ej. si dice "en miles de dólares", unit="miles USD").
   - Si no se especifica unidad en el texto, usa "unidades" o una unidad inferida razonable y añade una nota breve en "warnings".
   - Responde ÚNICAMENTE con JSON puro, sin texto adicional.`;
}

export function buildDiagnosisSystemPrompt(): string {
  return `Eres un analista cuantitativo especialista en descomposición clásica de series de tiempo (Tendencia, Estacionalidad, Ciclo e Irregularidad/Aleatorio).
Recibirás una serie temporal con sus observaciones y métricas estadísticas ya calculadas (regresión lineal, función de autocorrelación ACF, periodograma, fuerza estacional, fuerza cíclica por promedios móviles centrados PMC y análisis residual).

Devuelve EXCLUSIVAMENTE un objeto JSON válido con esta estructura exacta:
{
  "predominant": "estacional" | "ciclico" | "aleatorio" | "mixto",
  "executiveSummary": string,
  "estacional": {
    "presence": "Alto" | "Moderado" | "Bajo" | "No evidente",
    "observedSegments": string[],
    "justification": string
  },
  "ciclico": {
    "presence": "Alto" | "Moderado" | "Bajo" | "No evidente",
    "observedSegments": string[],
    "justification": string
  },
  "aleatorio": {
    "presence": "Alto" | "Moderado" | "Bajo" | "No evidente",
    "observedSegments": string[],
    "justification": string
  }
}

Definiciones rigurosas que debes respetar:
- Estacional: patrones repetitivos en intervalos fijos dentro de un ciclo conocido (ej. picos en verano o fin de año, trimestres Q4, días de semana). Si n=12 meses (un solo año), indica honestamente cuando corresponda que los repuntes coinciden con meses calendario específicos y sugiere ≥24 meses para confirmar recurrencia interanual.
- Cíclico: ondas u oscilaciones suaves de duración variable y más larga que un año (o múltiples periodos sin periodicidad fija), visibles en el promedio móvil centrado (PMC) sin tendencia y asociadas a ciclos económicos o de mercado.
- Aleatorio (irregular): fluctuaciones impredecibles, ruido residual (Y_t - PMC) o valores atípicos puntuales sin patrón repetitivo claro.

Reglas:
1. Fundamenta SIEMPRE cada tarjeta citando las métricas recibidas (R², fuerza estacional, ACF, PMC, varianza residual, puntos z) y tramos exactos de etiquetas/valores de la serie en "observedSegments".
2. Sé conciso, claro y riguroso en español (máximo 2-3 oraciones por justificación).
3. Responde ÚNICAMENTE con JSON puro.`;
}

export function buildDiagnosisUserPayload(input: z.infer<typeof DiagnoseRequestSchema>): string {
  return JSON.stringify(
    {
      serie: {
        titulo: input.dataset.title,
        unidad: input.dataset.unit,
        tipoPeriodo: input.dataset.periodType,
        observaciones: input.dataset.points,
      },
      metricasCalculadas: input.statistics,
    },
    null,
    2,
  );
}
