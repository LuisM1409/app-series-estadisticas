import type { MovingAverageOrder } from './types.ts';

export const EMPTY_VALUE = '—';

export function formatAverageCell(value: number | null, decimals = 2): string {
  if (value === null || !Number.isFinite(value)) return EMPTY_VALUE;
  return value.toLocaleString('es-ES', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatRawValue(value: number): string {
  return value.toLocaleString('es-ES', {
    maximumFractionDigits: 2,
  });
}

export function formatDeviationCell(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return EMPTY_VALUE;
  const formatted = formatAverageCell(value);
  return value > 0 ? `+${formatted}` : formatted;
}

export function formatPmcName(order: MovingAverageOrder): string {
  return order % 2 === 0 ? `PMC(${order}) SIMPLE` : `PMC(${order})`;
}

export function formatDeviationHeader(order: MovingAverageOrder): string {
  return `Y−${formatPmcName(order)}`;
}
