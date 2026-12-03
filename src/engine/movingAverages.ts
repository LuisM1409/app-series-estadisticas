import {
  ErrorMetrics,
  IntermediateEvenAverage,
  MOVING_AVERAGE_ORDERS,
  MovingAverageOrder,
  MovingAverageResult,
  MovingAverageSeriesMode,
  MovingAverageSeriesView,
  MovingAverageTableRow,
  TimeSeriesPoint,
} from './types.ts';

function roundTo(value: number, decimals = 4): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

/**
 * Computes OLS linear regression y = intercept + slope * x for x = 0..n-1.
 */
export function computeLinearTrendParams(values: number[]): {
  intercept: number;
  slope: number;
  rSquared: number;
} {
  const n = values.length;
  if (n === 0) {
    return { intercept: 0, slope: 0, rSquared: 0 };
  }
  if (n === 1) {
    return { intercept: values[0], slope: 0, rSquared: 0 };
  }

  const meanX = (n - 1) / 2;
  const meanY = values.reduce((acc, v) => acc + v, 0) / n;

  let sxx = 0;
  let sxy = 0;
  let syy = 0;

  for (let i = 0; i < n; i++) {
    const dx = i - meanX;
    const dy = values[i] - meanY;
    sxx += dx * dx;
    sxy += dx * dy;
    syy += dy * dy;
  }

  const slope = sxx > 0 ? sxy / sxx : 0;
  const intercept = meanY - slope * meanX;
  const rSquared = sxx > 0 && syy > 0 ? Math.min(1, Math.max(0, (sxy * sxy) / (sxx * syy))) : 0;

  return { intercept, slope, rSquared };
}

/**
 * Computes trailing Simple Moving Average aligned at the end of each k-period window.
 */
export function computeTrailingSMA(values: number[], order: MovingAverageOrder): Array<number | null> {
  const n = values.length;
  const result: Array<number | null> = Array(n).fill(null);
  if (n < order) {
    return result;
  }

  let windowSum = 0;
  for (let i = 0; i < n; i++) {
    windowSum += values[i];
    if (i >= order) {
      windowSum -= values[i - order];
    }
    if (i >= order - 1) {
      result[i] = roundTo(windowSum / order);
    }
  }
  return result;
}

/**
 * Computes Centered Moving Average:
 * - Odd order (3, 5): direct centered mean over [i - h .. i + h] where h = (k - 1) / 2.
 * - Even order (4, 6): one simple mean over k consecutive values. The window starting
 *   at j remains on the same row that previously held the 2xk result (j + k/2), without
 *   averaging two consecutive means.
 */
export function computeCenteredMA(
  points: TimeSeriesPoint[],
  order: MovingAverageOrder,
): {
  centered: Array<number | null>;
  intermediates: IntermediateEvenAverage[];
} {
  const n = points.length;
  const centered: Array<number | null> = Array(n).fill(null);
  const intermediates: IntermediateEvenAverage[] = [];

  if (order % 2 === 1) {
    if (n < order) {
      return { centered, intermediates };
    }
    const half = (order - 1) / 2;
    for (let i = half; i <= n - 1 - half; i++) {
      let sum = 0;
      for (let offset = -half; offset <= half; offset++) {
        sum += points[i + offset].value;
      }
      centered[i] = roundTo(sum / order);
    }
    return { centered, intermediates };
  }

  // Preserve the previous even-order row coverage: n - k values starting at row k / 2.
  if (n < order) {
    return { centered, intermediates };
  }

  const half = order / 2;
  const windowCount = n - order;
  for (let j = 0; j < windowCount; j++) {
    let sum = 0;
    for (let m = 0; m < order; m++) {
      sum += points[j + m].value;
    }
    const avg = roundTo(sum / order);
    const alignedIndex = j + half;
    centered[alignedIndex] = avg;
    intermediates.push({
      startIndex: j,
      endIndex: j + order - 1,
      spanLabel: `${points[j].label} – ${points[j + order - 1].label}`,
      centerPosition: alignedIndex + 1,
      value: avg,
    });
  }

  return { centered, intermediates };
}

function inferNextPeriodLabel(points: TimeSeriesPoint[]): string {
  if (points.length === 0) return 't+1';
  const lastLabel = points[points.length - 1].label.trim();

  const monthsEs = [
    'enero',
    'febrero',
    'marzo',
    'abril',
    'mayo',
    'junio',
    'julio',
    'agosto',
    'septiembre',
    'octubre',
    'noviembre',
    'diciembre',
  ];
  const monthsShortEs = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

  const lower = lastLabel.toLowerCase();
  for (let i = 0; i < monthsEs.length; i++) {
    if (lower.startsWith(monthsEs[i]) || lower === monthsShortEs[i] || lower.startsWith(`${monthsShortEs[i]} `)) {
      const nextMonth = monthsShortEs[(i + 1) % 12];
      const nextName = nextMonth.charAt(0).toUpperCase() + nextMonth.slice(1);
      const yearMatch = lastLabel.match(/(\d{4})/);
      if (yearMatch) {
        const year = Number(yearMatch[1]) + (i === 11 ? 1 : 0);
        return `${nextName} ${year} (Pron.)`;
      }
      return `${nextName} (Pron.)`;
    }
  }

  return `Periodo ${points.length + 1} (Pron.)`;
}

export function computeAllMovingAverages(points: TimeSeriesPoint[]): MovingAverageResult {
  const n = points.length;
  const values = points.map((p) => p.value);
  const { intercept, slope } = computeLinearTrendParams(values);

  const smaByOrder: Record<MovingAverageOrder, Array<number | null>> = {
    3: computeTrailingSMA(values, 3),
    4: computeTrailingSMA(values, 4),
    5: computeTrailingSMA(values, 5),
    6: computeTrailingSMA(values, 6),
  };

  const cma3 = computeCenteredMA(points, 3);
  const cma4 = computeCenteredMA(points, 4);
  const cma5 = computeCenteredMA(points, 5);
  const cma6 = computeCenteredMA(points, 6);

  const cmaByOrder: Record<MovingAverageOrder, Array<number | null>> = {
    3: cma3.centered,
    4: cma4.centered,
    5: cma5.centered,
    6: cma6.centered,
  };

  const rows: MovingAverageTableRow[] = points.map((point, i) => {
    const trendVal = roundTo(intercept + slope * i);
    const smaForecast: Record<MovingAverageOrder, number | null> = {
      3: i >= 3 ? smaByOrder[3][i - 1] : null,
      4: i >= 4 ? smaByOrder[4][i - 1] : null,
      5: i >= 5 ? smaByOrder[5][i - 1] : null,
      6: i >= 6 ? smaByOrder[6][i - 1] : null,
    };

    return {
      index: i,
      periodNumber: i + 1,
      label: point.label,
      value: point.value,
      smaEnd: {
        3: smaByOrder[3][i],
        4: smaByOrder[4][i],
        5: smaByOrder[5][i],
        6: smaByOrder[6][i],
      },
      smaForecast,
      cma: {
        3: cmaByOrder[3][i],
        4: cmaByOrder[4][i],
        5: cmaByOrder[5][i],
        6: cmaByOrder[6][i],
      },
      trend: trendVal,
      detrended: roundTo(point.value - trendVal),
    };
  });

  const accuracy = {} as Record<MovingAverageOrder, ErrorMetrics>;
  for (const order of MOVING_AVERAGE_ORDERS) {
    let absErrSum = 0;
    let sqErrSum = 0;
    let pctErrSum = 0;
    let validMape = true;
    let sampleCount = 0;

    for (let i = order; i < n; i++) {
      const forecast = rows[i].smaForecast[order];
      if (forecast === null) continue;
      const err = values[i] - forecast;
      absErrSum += Math.abs(err);
      sqErrSum += err * err;
      if (values[i] === 0) {
        validMape = false;
      } else {
        pctErrSum += Math.abs(err / values[i]) * 100;
      }
      sampleCount++;
    }

    const nextForecast = n >= order ? smaByOrder[order][n - 1] : null;
    accuracy[order] = {
      order,
      sampleCount,
      mad: sampleCount > 0 ? roundTo(absErrSum / sampleCount, 2) : null,
      mse: sampleCount > 0 ? roundTo(sqErrSum / sampleCount, 2) : null,
      mape: sampleCount > 0 && validMape ? roundTo(pctErrSum / sampleCount, 2) : null,
      nextForecast,
    };
  }

  return {
    rows,
    intermediateEvenMAs: {
      4: cma4.intermediates,
      6: cma6.intermediates,
    },
    accuracy,
    nextForecastLabel: inferNextPeriodLabel(points),
  };
}

/**
 * Canonical full-row view for one moving-average series. Every table, panel,
 * chart badge and classifier reads coverage and values through this selector.
 * Even orders use the centered simple series for both PMS and PMC so the two
 * table modes expose exactly the same values on exactly the same rows.
 */
export function getMovingAverageSeriesView(
  result: MovingAverageResult,
  mode: MovingAverageSeriesMode,
  order: MovingAverageOrder,
): MovingAverageSeriesView {
  const useCenteredSeries = mode === 'pmc' || order % 2 === 0;
  const rows = result.rows.map((row) => ({
    index: row.index,
    periodNumber: row.periodNumber,
    label: row.label,
    value: useCenteredSeries ? row.cma[order] : row.smaEnd[order],
  }));
  const populated = rows.filter((row) => row.value !== null);

  return {
    mode,
    order,
    rows,
    valueCount: populated.length,
    firstValueIndex: populated[0]?.index ?? null,
    lastValueIndex: populated[populated.length - 1]?.index ?? null,
  };
}
