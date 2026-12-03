import {
  MovingAverageOrder,
  MovingAverageResult,
  PatternDiagnosis,
  SeriesStatistics,
  TimeSeriesDataset,
} from '../../engine/types.ts';
import { ApiRequestError } from '../../services/api.ts';
import { ErrorAlert } from '../common/ErrorAlert.tsx';
import { DeviationResidualsChart } from './DeviationResidualsChart.tsx';
import { PatternDiagnosisPanel } from './PatternDiagnosisPanel.tsx';
import { SeriesComparisonChart } from './SeriesComparisonChart.tsx';

interface ChartsViewProps {
  dataset: TimeSeriesDataset;
  maResult: MovingAverageResult;
  statistics: SeriesStatistics;
  diagnosis: PatternDiagnosis;
  selectedOrders: MovingAverageOrder[];
  onToggleOrder: (order: MovingAverageOrder) => void;
  isClassifying: boolean;
  classifyError: ApiRequestError | Error | null;
  onDismissClassifyError: () => void;
  onRefreshAiDiagnosis: () => void;
}

export function ChartsView({
  dataset,
  maResult,
  statistics,
  diagnosis,
  selectedOrders,
  onToggleOrder,
  isClassifying,
  classifyError,
  onDismissClassifyError,
  onRefreshAiDiagnosis,
}: ChartsViewProps) {
  return (
    <div className="space-y-6">
      <SeriesComparisonChart
        dataset={dataset}
        maResult={maResult}
        selectedOrders={selectedOrders}
        onToggleOrder={onToggleOrder}
      />

      <DeviationResidualsChart maResult={maResult} statistics={statistics} />

      {classifyError && (
        <ErrorAlert error={classifyError} onDismiss={onDismissClassifyError} />
      )}

      <PatternDiagnosisPanel
        diagnosis={diagnosis}
        statistics={statistics}
        isClassifying={isClassifying}
        onRefreshAiDiagnosis={onRefreshAiDiagnosis}
      />
    </div>
  );
}
