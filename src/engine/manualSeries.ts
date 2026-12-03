import { PeriodType, TimeSeriesDataset, TimeSeriesPoint } from './types.ts';

export interface ManualSeriesInput {
  title: string;
  unit: string;
  periodType: PeriodType;
  valuesText: string;
  labelsText?: string;
}

export interface ManualSeriesParseResult {
  dataset: TimeSeriesDataset | null;
  values: number[];
  invalidTokens: string[];
  errors: string[];
}

const MONTH_LABELS = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
];

function defaultLabel(periodType: PeriodType, index: number): string {
  switch (periodType) {
    case 'mes':
      return MONTH_LABELS[index % 12];
    case 'trimestre':
      return `T${(index % 4) + 1}`;
    case 'semana':
      return `S${index + 1}`;
    case 'dia':
      return `D${index + 1}`;
    case 'anio':
      return `Anio ${index + 1}`;
    case 'periodo':
    default:
      return `P${index + 1}`;
  }
}

export function parseManualValues(text: string): {
  values: number[];
  invalidTokens: string[];
} {
  const tokens = text
    .trim()
    .split(/[\s,;]+/)
    .map((token) => token.trim())
    .filter(Boolean);

  const values: number[] = [];
  const invalidTokens: string[] = [];

  for (const token of tokens) {
    const value = Number(token);
    if (Number.isFinite(value)) {
      values.push(value);
    } else {
      invalidTokens.push(token);
    }
  }

  return { values, invalidTokens };
}

export function parseManualSeriesInput(input: ManualSeriesInput): ManualSeriesParseResult {
  const { values, invalidTokens } = parseManualValues(input.valuesText);
  const errors: string[] = [];

  if (invalidTokens.length > 0) {
    errors.push(
      `Valores no numéricos: ${invalidTokens.slice(0, 6).join(', ')}${invalidTokens.length > 6 ? '…' : ''}. Usa punto para decimales y separa con comas, espacios o saltos de línea.`,
    );
  }
  if (values.length < 3) {
    errors.push('Ingresa al menos 3 valores numéricos para poder calcular promedios móviles y clasificar la serie.');
  }
  if (!input.title.trim()) {
    errors.push('Escribe un título para identificar la serie.');
  }

  const providedLabels = (input.labelsText ?? '')
    .split(/[\n,;]+/)
    .map((label) => label.trim())
    .filter(Boolean);

  if (providedLabels.length > 0 && providedLabels.length !== values.length) {
    errors.push(
      `Hay ${providedLabels.length} etiquetas para ${values.length} valores. Deja las etiquetas vacías para generarlas automáticamente o iguala la cantidad.`,
    );
  }

  if (errors.length > 0) {
    return { dataset: null, values, invalidTokens, errors };
  }

  const points: TimeSeriesPoint[] = values.map((value, index) => ({
    id: `manual-${index + 1}`,
    label: providedLabels[index] ?? defaultLabel(input.periodType, index),
    value,
  }));

  return {
    dataset: {
      title: input.title.trim(),
      unit: input.unit.trim() || 'unidades',
      periodType: input.periodType,
      points,
      warnings: [],
    },
    values,
    invalidTokens,
    errors,
  };
}
