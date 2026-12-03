import {
  ArrowRight,
  BarChart3,
  Sparkles,
  Table2,
  TrendingDown,
  TrendingUp,
  Minus,
  WifiOff,
  Zap,
} from 'lucide-react';
import { EXAMPLE_PRESETS } from '../../engine/presets.ts';
import {
  ExamplePreset,
  MovingAverageOrder,
  MovingAverageResult,
  PatternDiagnosis,
  SeriesStatistics,
  TimeSeriesDataset,
} from '../../engine/types.ts';
import { ApiRequestError } from '../../services/api.ts';
import { AnalysisSkeleton } from '../common/AnalysisSkeleton.tsx';
import { ErrorAlert } from '../common/ErrorAlert.tsx';
import { GridPattern } from '../react-bits/GridPattern.tsx';
import { ServerWakeNotice } from '../common/ServerWakeNotice.tsx';
import { SplitText } from '../react-bits/SplitText.tsx';
import { SpotlightCard } from '../react-bits/SpotlightCard.tsx';
import { ActiveTab } from '../layout/MobileShell.tsx';
import { EditableSeriesPanel } from './EditableSeriesPanel.tsx';
import { ManualEntryPanel } from './ManualEntryPanel.tsx';

export type InputMode = 'ai' | 'manual';

interface SummaryViewProps {
  inputMode: InputMode;
  onInputModeChange: (mode: InputMode) => void;
  promptText: string;
  onPromptChange: (value: string) => void;
  onExtractWithAi: () => void;
  onRetryExtract: () => void;
  onLoadPresetDirect: (preset: ExamplePreset) => void;
  onStartManualEntry: () => void;
  selectedOrders: MovingAverageOrder[];
  onManualSubmit: (dataset: TimeSeriesDataset, orders: MovingAverageOrder[]) => void;
  isParsing: boolean;
  isClassifying: boolean;
  error: ApiRequestError | Error | null;
  onDismissError: () => void;
  draftDataset: TimeSeriesDataset | null;
  onDraftChange: (next: TimeSeriesDataset) => void;
  onCalculate: () => void;
  onResetDraft: () => void;
  canResetDraft: boolean;
  isDraftDirty: boolean;
  draftSourceLabel: string;
  calculatedDataset: TimeSeriesDataset | null;
  maResult: MovingAverageResult | null;
  statistics: SeriesStatistics | null;
  diagnosis: PatternDiagnosis | null;
  onNavigate: (tab: ActiveTab) => void;
}

function formatNum(value: number | null, decimals = 2): string {
  if (value === null || !Number.isFinite(value)) return '—';
  return value.toLocaleString('es-ES', {
    minimumFractionDigits: Number.isInteger(value) ? 0 : decimals,
    maximumFractionDigits: decimals,
  });
}

export function SummaryView({
  inputMode,
  onInputModeChange,
  promptText,
  onPromptChange,
  onExtractWithAi,
  onRetryExtract,
  onLoadPresetDirect,
  onStartManualEntry,
  selectedOrders,
  onManualSubmit,
  isParsing,
  isClassifying,
  error,
  onDismissError,
  draftDataset,
  onDraftChange,
  onCalculate,
  onResetDraft,
  canResetDraft,
  isDraftDirty,
  draftSourceLabel,
  calculatedDataset,
  maResult,
  statistics,
  diagnosis,
  onNavigate,
}: SummaryViewProps) {
  const TrendIcon =
    statistics?.trend.direction === 'ascendente'
      ? TrendingUp
      : statistics?.trend.direction === 'descendente'
        ? TrendingDown
        : Minus;

  return (
    <div className="space-y-6">
      {/* Hero Telemetry Card */}
      <SpotlightCard className="p-5 sm:p-7">
        <GridPattern />
        <div className="relative z-10 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-subtle bg-surface px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-accent">
              <Sparkles className="h-3 w-3" strokeWidth={1.5} />
              Motor estadístico + IA estructurada
            </span>
            <h1 className="text-xl font-bold text-primary sm:text-2xl">
              <SplitText text="Series de tiempo desde texto o datos" />
            </h1>
            <p className="text-xs sm:text-sm leading-relaxed text-muted">
              Pega un enunciado con cifras temporales, valida o ajusta los datos extraídos y obtén
              promedios móviles simples y centrados, con ventanas simples alineadas para órdenes pares, gráficas interactivas y
              diagnóstico estacional, cíclico y aleatorio.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onStartManualEntry}
              className="interactive-control inline-flex items-center gap-1.5 rounded-xl border border-subtle bg-surface px-3 py-2 text-xs font-medium text-primary hover:border-strong"
            >
              <WifiOff className="h-3.5 w-3.5 text-accent" strokeWidth={1.5} />
              Modo manual offline
            </button>
          </div>
        </div>
      </SpotlightCard>

      {/* Free-text Prompt Input + Quick Examples */}
      <section className="hard-edge-card rounded-2xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div
            role="tablist"
            aria-label="Modo de entrada de datos"
            className="inline-flex self-start rounded-xl border border-subtle bg-surface p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={inputMode === 'ai'}
              onClick={() => onInputModeChange('ai')}
              className={`interactive-control inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                inputMode === 'ai'
                  ? 'border border-strong bg-elevated text-primary'
                  : 'border border-transparent text-muted hover:text-primary'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 text-accent" strokeWidth={1.5} />
              IA en la nube
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={inputMode === 'manual'}
              onClick={() => onInputModeChange('manual')}
              className={`interactive-control inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                inputMode === 'manual'
                  ? 'border border-strong bg-elevated text-primary'
                  : 'border border-transparent text-muted hover:text-primary'
              }`}
            >
              <WifiOff className="h-3.5 w-3.5 text-accent" strokeWidth={1.5} />
              Manual offline
            </button>
          </div>
          <p className="font-mono text-[10px] uppercase tracking-wider text-muted">
            {inputMode === 'ai' ? 'Render / puede despertar' : 'Sin red / calculo local'}
          </p>
        </div>

        {inputMode === 'ai' && (
          <>
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="series-prompt-input"
              className="font-mono text-[11px] uppercase tracking-wider text-muted"
            >
              Enunciado o descripción de la serie
            </label>
            {promptText.trim().length > 0 && (
              <button
                type="button"
                onClick={() => onPromptChange('')}
                className="interactive-control font-mono text-[11px] text-muted hover:text-primary"
              >
                Limpiar texto
              </button>
            )}
          </div>

          <textarea
            id="series-prompt-input"
            rows={4}
            value={promptText}
            onChange={(e) => onPromptChange(e.target.value)}
            placeholder="Ejemplo: Las ventas mensuales de monitores gamer durante 12 meses fueron: enero 145, febrero 132, marzo 158..."
            className="interactive-control w-full resize-y rounded-xl border border-subtle bg-surface p-3.5 text-sm leading-relaxed text-primary placeholder:text-muted/60 focus:border-accent focus:outline-none"
          />
        </div>

        {/* Quick Example Chips */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider text-muted">
              Ejemplos rápidos (cargar texto y datos)
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {EXAMPLE_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onLoadPresetDirect(preset)}
                className="interactive-control group inline-flex items-center gap-2 rounded-xl border border-subtle bg-surface px-3 py-2 text-left hover:border-strong"
              >
                <Zap className="h-3.5 w-3.5 text-accent shrink-0" strokeWidth={1.5} />
                <span className="text-xs font-medium text-primary">{preset.shortLabel}</span>
                <span className="hidden sm:inline font-mono text-[10px] text-muted border-l border-subtle pl-2">
                  {preset.badge}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="text-[11px] text-muted">
            El texto se procesa en el servidor mediante esquema JSON estricto con detección de datos faltantes.
          </p>
          <button
            type="button"
            onClick={onExtractWithAi}
            disabled={isParsing || promptText.trim().length < 8}
            className="interactive-control w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold disabled:opacity-45"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-contrast)',
            }}
          >
            <Sparkles className="h-4 w-4" strokeWidth={1.5} />
            {isParsing ? 'Extrayendo con IA…' : 'Extraer datos con IA'}
          </button>
        </div>
          </>
        )}

        {inputMode === 'manual' && (
          <ManualEntryPanel
            initialDataset={draftDataset}
            initialOrders={selectedOrders}
            isCalculating={isClassifying}
            onSubmit={onManualSubmit}
          />
        )}
      </section>

      {/* Error Alert */}
      {error && (
        <ErrorAlert
          error={error}
          onDismiss={onDismissError}
          onRetry={onRetryExtract}
          onManualEntry={onStartManualEntry}
        />
      )}

      {/* Skeleton when extracting */}
      {isParsing && (
        <div className="space-y-3">
          <ServerWakeNotice context="parse" onUseManual={onStartManualEntry} />
          <AnalysisSkeleton mode="parsing" />
        </div>
      )}

      {/* Editable Extracted Review Panel */}
      {!isParsing && draftDataset && (
        <EditableSeriesPanel
          draft={draftDataset}
          onChange={onDraftChange}
          onCalculate={onCalculate}
          onResetToOriginal={onResetDraft}
          canReset={canResetDraft}
          isDirty={isDraftDirty}
          isCalculating={isClassifying}
          sourceLabel={draftSourceLabel}
        />
      )}

      {isClassifying && <ServerWakeNotice context="classify" />}

      {/* Executive Summary after Calculation */}
      {calculatedDataset && statistics && maResult && diagnosis && (
        <section aria-label="Resumen calculado" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base sm:text-lg font-semibold text-primary">
                {calculatedDataset.title}
              </h2>
              <p className="font-mono text-xs text-muted tabular-nums">
                {statistics.count} periodos · Unidad: {calculatedDataset.unit}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigate('tablas')}
                className="interactive-control inline-flex items-center gap-1.5 rounded-xl border border-subtle bg-elevated px-3 py-2 text-xs font-medium text-primary hover:border-strong"
              >
                <Table2 className="h-3.5 w-3.5 text-accent" strokeWidth={1.5} />
                Ver Tablas
              </button>
              <button
                type="button"
                onClick={() => onNavigate('graficas')}
                className="interactive-control inline-flex items-center gap-1.5 rounded-xl border border-strong bg-subtle px-3 py-2 text-xs font-semibold text-primary hover:border-accent"
              >
                <BarChart3 className="h-3.5 w-3.5 text-accent" strokeWidth={1.5} />
                Ver Gráficas e IA
                <ArrowRight className="h-3.5 w-3.5 text-muted" strokeWidth={1.5} />
              </button>
            </div>
          </div>

          {/* Asymmetric Bento Metrics */}
          <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
            <div className="hard-edge-card rounded-2xl p-4 space-y-1">
              <span className="font-mono text-[10px] uppercase tracking-wider text-muted">
                Media · Desv. (CV)
              </span>
              <p className="font-mono text-lg sm:text-xl font-semibold text-primary tabular-nums">
                {formatNum(statistics.mean)}
              </p>
              <p className="font-mono text-[11px] text-muted tabular-nums">
                σ={formatNum(statistics.stdDev)} · CV={(statistics.cv * 100).toFixed(1)}%
              </p>
            </div>

            <div className="hard-edge-card rounded-2xl p-4 space-y-1">
              <span className="font-mono text-[10px] uppercase tracking-wider text-muted">
                Rango observado
              </span>
              <p className="font-mono text-lg sm:text-xl font-semibold text-primary tabular-nums">
                {formatNum(statistics.min.value, 1)} → {formatNum(statistics.max.value, 1)}
              </p>
              <p className="font-mono text-[11px] text-muted truncate">
                {statistics.min.label} a {statistics.max.label}
              </p>
            </div>

            <div className="hard-edge-card rounded-2xl p-4 space-y-1">
              <span className="font-mono text-[10px] uppercase tracking-wider text-muted">
                Tendencia Lineal
              </span>
              <div className="flex items-center gap-1.5">
                <TrendIcon className="h-4 w-4 text-accent" strokeWidth={1.5} />
                <p className="text-base sm:text-lg font-semibold capitalize text-primary">
                  {statistics.trend.direction}
                </p>
              </div>
              <p className="font-mono text-[11px] text-muted tabular-nums">
                R²={statistics.trend.rSquared.toFixed(2)} ·{' '}
                {statistics.trend.percentChange >= 0 ? '+' : ''}
                {statistics.trend.percentChange.toFixed(1)}%
              </p>
            </div>

            <div className="hard-edge-card rounded-2xl p-4 space-y-1">
              <span className="font-mono text-[10px] uppercase tracking-wider text-muted">
                Pronóstico {maResult.nextForecastLabel}
              </span>
              <p className="font-mono text-lg sm:text-xl font-semibold text-accent tabular-nums">
                {formatNum(maResult.accuracy[3].nextForecast)}
              </p>
              <p className="font-mono text-[11px] text-muted tabular-nums">
                PMS(3) · MAPE{' '}
                {maResult.accuracy[3].mape !== null ? `${maResult.accuracy[3].mape}%` : 'N/D'}
              </p>
            </div>
          </div>

          {/* Predominant Pattern Quick Banner */}
          <div className="hard-edge-card rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[10px] uppercase tracking-wider text-muted">
                  Comportamiento predominante:
                </span>
                <span
                  className="rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    color: 'var(--accent)',
                  }}
                >
                  {diagnosis.predominant}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-primary/90 leading-relaxed">
                {diagnosis.executiveSummary}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('graficas')}
              className="interactive-control shrink-0 inline-flex items-center gap-1.5 rounded-xl border border-subtle bg-surface px-3.5 py-2 text-xs font-medium text-primary hover:border-strong"
            >
              <span>Ver diagnóstico completo</span>
              <ArrowRight className="h-3.5 w-3.5 text-accent" strokeWidth={1.5} />
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
