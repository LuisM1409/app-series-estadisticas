import type {
  MovingAverageOrder,
  MovingAverageResult,
  PatternDiagnosis,
  SeriesPatternClassification,
  TimeSeriesDataset,
} from '../engine/types.ts';
import { formatPmcName } from '../engine/format.ts';
import {
  classifyMovingAverageSeries,
  getDominantPattern,
} from '../engine/statistics.ts';

export interface ReportSeriesClassification {
  key: string;
  name: string;
  mode: 'raw' | 'pms' | 'pmc';
  order?: MovingAverageOrder;
  classification: SeriesPatternClassification | null;
}

export function getReportSeriesClassifications(
  dataset: TimeSeriesDataset,
  maResult: MovingAverageResult,
  diagnosis: PatternDiagnosis,
  selectedOrders: MovingAverageOrder[],
  modes: Array<'pms' | 'pmc'>,
): ReportSeriesClassification[] {
  const sortedOrders = [...selectedOrders].sort((a, b) => a - b);
  const result: ReportSeriesClassification[] = [
    {
      key: 'raw',
      name: 'Serie Y_t',
      mode: 'raw',
      classification: getDominantPattern(diagnosis),
    },
  ];

  for (const order of sortedOrders) {
    for (const mode of modes) {
      result.push({
        key: `${mode}-${order}`,
        name: mode === 'pms' ? `PMS(${order})` : formatPmcName(order),
        mode,
        order,
        classification: classifyMovingAverageSeries(dataset, maResult, mode, order),
      });
    }
  }

  return result;
}
