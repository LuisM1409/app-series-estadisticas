import { describe, expect, it } from 'vitest';
import { parseManualSeriesInput, parseManualValues } from '../src/engine/manualSeries.ts';

describe('Entrada manual offline', () => {
  it('acepta valores separados por comas, espacios y saltos de línea', () => {
    const parsed = parseManualValues('142, 151  168\n159,176\n184');
    expect(parsed.values).toEqual([142, 151, 168, 159, 176, 184]);
    expect(parsed.invalidTokens).toEqual([]);
  });

  it('construye un dataset determinista y genera etiquetas mensuales', () => {
    const result = parseManualSeriesInput({
      title: 'Ventas del curso',
      unit: 'unidades',
      periodType: 'mes',
      valuesText: '142, 151, 168, 159',
    });

    expect(result.errors).toEqual([]);
    expect(result.dataset?.points).toEqual([
      { id: 'manual-1', label: 'Ene', value: 142 },
      { id: 'manual-2', label: 'Feb', value: 151 },
      { id: 'manual-3', label: 'Mar', value: 168 },
      { id: 'manual-4', label: 'Abr', value: 159 },
    ]);
  });

  it('respeta etiquetas personalizadas cuando coinciden con la cantidad de valores', () => {
    const result = parseManualSeriesInput({
      title: 'Serie trimestral',
      unit: 'MWh',
      periodType: 'trimestre',
      valuesText: '10 20 30',
      labelsText: 'T1 2025, T2 2025, T3 2025',
    });

    expect(result.dataset?.points.map((point) => point.label)).toEqual([
      'T1 2025',
      'T2 2025',
      'T3 2025',
    ]);
  });

  it('reporta valores inválidos y cantidades insuficientes sin llamar a la IA', () => {
    const result = parseManualSeriesInput({
      title: 'Serie inválida',
      unit: 'unidades',
      periodType: 'periodo',
      valuesText: '10, abc, 20',
    });

    expect(result.dataset).toBeNull();
    expect(result.invalidTokens).toEqual(['abc']);
    expect(result.errors.join(' ')).toContain('al menos 3');
  });
});
