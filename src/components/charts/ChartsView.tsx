import { useRef, useState } from 'react';
import { AlertTriangle, FileDown } from 'lucide-react';
import {
  MovingAverageOrder,
  MovingAverageResult,
  PatternDiagnosis,
  SeriesStatistics,
  TimeSeriesDataset,
} from '../../engine/types.ts';
import { formatPmcName } from '../../engine/format.ts';
import { ApiRequestError } from '../../services/api.ts';
import {
  captureChartElement,
  type ReportChartLegendItem,
} from '../../services/chartCapture.ts';
import type { DocxReportChart } from '../../services/docxReport.ts';
import { getReportSeriesClassifications } from '../../services/reportData.ts';
import { resolveReportPalette } from '../../services/reportTheme.ts';
import { ErrorAlert } from '../common/ErrorAlert.tsx';
import { ServerWakeNotice } from '../common/ServerWakeNotice.tsx';
import { DeviationResidualsChart } from './DeviationResidualsChart.tsx';
import { PatternDiagnosisPanel } from './PatternDiagnosisPanel.tsx';
import { SeriesComparisonChart, type ChartMaMode } from './SeriesComparisonChart.tsx';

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
  statementText: string;
  includeDeviations: boolean;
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
  statementText,
  includeDeviations,
}: ChartsViewProps) {
  const [maMode, setMaMode] = useState<ChartMaMode>('pms');
  const [showTrend, setShowTrend] = useState<boolean>(true);
  const [showForecast, setShowForecast] = useState<boolean>(true);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportMessage, setExportMessage] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const comparisonRef = useRef<HTMLDivElement>(null);
  const residualsRef = useRef<HTMLDivElement>(null);

  const sortedOrders = [...selectedOrders].sort((a, b) => a - b);

  const handleExportDocx = async () => {
    if (sortedOrders.length === 0) {
      setExportError('Activa al menos un orden PMC antes de exportar el reporte.');
      return;
    }

    setIsExporting(true);
    setExportMessage(null);
    setExportError(null);

    try {
      const palette = resolveReportPalette();
      const activeModes: Array<'pms' | 'pmc'> =
        maMode === 'both' ? ['pms', 'pmc'] : [maMode];
      const classifications = getReportSeriesClassifications(
        dataset,
        maResult,
        diagnosis,
        sortedOrders,
        activeModes,
      );
      const comparisonBadges = classifications.map((item) => ({
        name: item.name,
        color:
          item.mode === 'raw'
            ? palette.raw
            : palette.series[item.order as MovingAverageOrder],
        classification: item.classification?.label ?? 'Sin datos',
      }));
      const comparisonLegend: ReportChartLegendItem[] = [
        { label: 'Original Y_t', color: palette.raw },
      ];
      if (showTrend) {
        comparisonLegend.push({ label: 'Tendencia OLS', color: palette.trend, dashed: true });
      }
      if (maMode === 'pms' || maMode === 'both') {
        sortedOrders.forEach((order) => {
          comparisonLegend.push({ label: `PMS(${order})`, color: palette.series[order] });
          if (showForecast) {
            comparisonLegend.push({
              label: `Pron. PMS(${order})`,
              color: palette.series[order],
              dashed: true,
            });
          }
        });
      }
      if (maMode === 'pmc' || maMode === 'both') {
        sortedOrders.forEach((order) => {
          comparisonLegend.push({
            label: formatPmcName(order),
            color: palette.series[order],
            dashed: maMode === 'both',
          });
        });
      }

      const comparisonImage = await captureChartElement(comparisonRef.current, {
        title: 'Serie original vs. promedios móviles',
        subtitle: `${dataset.title} · ${dataset.unit} · ${maResult.rows.length} periodos`,
        legend: comparisonLegend,
        badges: comparisonBadges,
        palette,
      });

      const referenceOrder = statistics.cyclicality.referenceOrder;
      const residualClassifications = getReportSeriesClassifications(
        dataset,
        maResult,
        diagnosis,
        [referenceOrder],
        ['pmc'],
      );
      const residualBadges = residualClassifications.map((item) => ({
        name: item.name,
        color:
          item.mode === 'raw'
            ? palette.raw
            : palette.series[item.order as MovingAverageOrder],
        classification: item.classification?.label ?? 'Sin datos',
      }));
      const residualImage = await captureChartElement(residualsRef.current, {
        title: 'Indicador de desviación y residuales',
        subtitle: `Y_t − ${formatPmcName(referenceOrder)} y oscilaciones sin tendencia · bandas ±1σ`,
        legend: [
          { label: 'Desviación respecto al cero', color: palette.accent },
          { label: 'Bandas ±1σ', color: palette.muted, dashed: true },
        ],
        badges: residualBadges,
        palette,
      });

      const charts: DocxReportChart[] = [];
      if (comparisonImage) {
        charts.push({
          ...comparisonImage,
          heading: 'Serie original vs. promedios móviles',
          caption: `Curvas activas: ${maMode.toUpperCase()}. La clasificación usa el color exacto de cada serie.`,
          badges: comparisonBadges,
        });
      }
      if (residualImage) {
        charts.push({
          ...residualImage,
          heading: 'Desviaciones y residuales',
          caption: `Contraste de Y_t contra ${formatPmcName(referenceOrder)} y la tendencia lineal.`,
          badges: residualBadges,
        });
      }

      const [{ buildDocxReport, buildDocxFilename }, { deliverDocxFile }] = await Promise.all([
        import('../../services/docxReport.ts'),
        import('../../services/reportDelivery.ts'),
      ]);
      const report = await buildDocxReport({
        dataset,
        maResult,
        statistics,
        diagnosis,
        selectedOrders: sortedOrders,
        includeDeviations,
        statement: statementText,
        charts,
        palette,
      });
      const delivery = await deliverDocxFile(
        report,
        buildDocxFilename(dataset.title),
        `Reporte PMC · ${dataset.title}`,
      );
      setExportMessage(delivery.message);
    } catch (error) {
      setExportError(
        error instanceof Error
          ? error.message
          : 'No se pudo generar el reporte Word. Intenta nuevamente.',
      );
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      {isClassifying && <ServerWakeNotice context='classify' />}

      <section className="hard-edge-card rounded-2xl p-4 sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <span className="font-mono text-[10px] uppercase tracking-wider text-accent">
              Reporte listo para compartir
            </span>
            <h1 className="text-lg font-semibold text-primary sm:text-xl">Análisis gráfico y Word</h1>
            <p className="max-w-xl text-xs leading-relaxed text-muted">
              Exporta un .docx con la tabla PMC activa, las gráficas capturadas y la clasificación
              Cíclico / Estacional / Aleatorio coloreada por serie. Funciona también sin conexión.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              void handleExportDocx();
            }}
            disabled={isExporting || sortedOrders.length === 0}
            aria-busy={isExporting}
            className="interactive-control inline-flex w-full items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-contrast)',
            }}
          >
            {isExporting ? (
              <span className="skeleton-shimmer h-1.5 w-5 rounded-full" aria-hidden="true" />
            ) : (
              <FileDown className="h-4 w-4" strokeWidth={1.5} />
            )}
            {isExporting ? 'Generando reporte…' : 'Exportar DOCX'}
          </button>
        </div>

        {exportMessage && (
          <p
            role="status"
            className="mt-3 rounded-xl border border-subtle px-3 py-2 font-mono text-[11px] text-primary"
            style={{ backgroundColor: 'var(--accent-soft)' }}
          >
            {exportMessage}
          </p>
        )}
        {exportError && (
          <p
            role="alert"
            className="mt-3 flex items-start gap-2 rounded-xl border border-subtle px-3 py-2 text-xs"
            style={{ backgroundColor: 'var(--status-danger-bg)', color: 'var(--status-danger-fg)' }}
          >
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
            {exportError}
          </p>
        )}
      </section>

      <div ref={comparisonRef}>
        <SeriesComparisonChart
          dataset={dataset}
          maResult={maResult}
          diagnosis={diagnosis}
          selectedOrders={selectedOrders}
          onToggleOrder={onToggleOrder}
          maMode={maMode}
          onMaModeChange={setMaMode}
          showTrend={showTrend}
          onShowTrendChange={setShowTrend}
          showForecast={showForecast}
          onShowForecastChange={setShowForecast}
        />
      </div>

      <div ref={residualsRef}>
        <DeviationResidualsChart maResult={maResult} statistics={statistics} />
      </div>

      {classifyError && (
        <ErrorAlert
          error={classifyError}
          onDismiss={onDismissClassifyError}
          onRetry={onRefreshAiDiagnosis}
        />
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
