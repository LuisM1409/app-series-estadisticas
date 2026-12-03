import { useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { MovingAverageResult, SeriesStatistics } from '../../engine/types.ts';
import { formatPmcName } from '../../engine/format.ts';
import { getMovingAverageSeriesView } from '../../engine/movingAverages.ts';

interface DeviationResidualsChartProps {
  maResult: MovingAverageResult;
  statistics: SeriesStatistics;
}

type IndicatorMode = 'cma_deviation' | 'detrended';

export function DeviationResidualsChart({
  maResult,
  statistics,
}: DeviationResidualsChartProps) {
  const [mode, setMode] = useState<IndicatorMode>('cma_deviation');
  const refOrder = statistics.cyclicality.referenceOrder;
  const pmcName = formatPmcName(refOrder);
  const referenceSeries = getMovingAverageSeriesView(maResult, 'pmc', refOrder);
  const fallbackSeries = getMovingAverageSeriesView(maResult, 'pmc', 3);

  const chartData = maResult.rows.map((row, index) => {
    const cmaVal = referenceSeries.rows[index].value ?? fallbackSeries.rows[index].value;
    const value =
      mode === 'cma_deviation'
        ? cmaVal !== null
          ? Number((row.value - cmaVal).toFixed(2))
          : null
        : Number(row.detrended.toFixed(2));

    return {
      label: row.label,
      deviation: value,
    };
  });

  const sigma =
    mode === 'cma_deviation'
      ? statistics.irregularity.residualStdDev
      : Number(
          Math.sqrt(
            maResult.rows.reduce((acc, r) => acc + r.detrended ** 2, 0) /
              Math.max(1, maResult.rows.length),
          ).toFixed(2),
        );

  return (
    <section className="hard-edge-card rounded-2xl p-4 sm:p-6 space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base sm:text-lg font-semibold text-primary">
            Indicador de Desviación y Residuales
          </h2>
          <p className="text-xs text-muted">
            {mode === 'cma_deviation'
              ? `Aísla estacionalidad e irregularidad (Y_t − ${pmcName}) respecto al cero.`
              : 'Muestra oscilaciones cíclicas y estacionales al retirar la tendencia lineal (Y_t − Tendencia).'}
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-subtle bg-surface p-1 self-start">
          <button
            type="button"
            onClick={() => setMode('cma_deviation')}
            className={`interactive-control rounded-lg px-2.5 py-1 font-mono text-[11px] font-medium ${
              mode === 'cma_deviation'
                ? 'bg-elevated text-accent border border-strong'
                : 'text-muted hover:text-primary border border-transparent'
            }`}
          >
            Y_t − {pmcName}
          </button>
          <button
            type="button"
            onClick={() => setMode('detrended')}
            className={`interactive-control rounded-lg px-2.5 py-1 font-mono text-[11px] font-medium ${
              mode === 'detrended'
                ? 'bg-elevated text-accent border border-strong'
                : 'text-muted hover:text-primary border border-transparent'
            }`}
          >
            Sin tendencia
          </button>
        </div>
      </div>

      <div className="h-56 sm:h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 10, right: 12, left: -12, bottom: 4 }}>
            <defs>
              <linearGradient id="devFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--accent)" stopOpacity={0.28} />
                <stop offset="95%" stopColor="var(--accent)" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fill: 'var(--text-muted)', fontSize: 11, fontFamily: 'JetBrains Mono' }}
              tickLine={false}
              axisLine={{ stroke: 'var(--border-subtle)' }}
              interval="preserveStartEnd"
              minTickGap={16}
            />
            <YAxis
              tick={{ fill: 'var(--text-muted)', fontSize: 11, fontFamily: 'JetBrains Mono' }}
              tickLine={false}
              axisLine={false}
              width={56}
            />
            <ReferenceLine y={0} stroke="var(--text-muted)" strokeWidth={1.2} />
            {sigma > 0 && (
              <>
                <ReferenceLine
                  y={sigma}
                  stroke="var(--series-ma4)"
                  strokeDasharray="4 4"
                  strokeOpacity={0.65}
                />
                <ReferenceLine
                  y={-sigma}
                  stroke="var(--series-ma4)"
                  strokeDasharray="4 4"
                  strokeOpacity={0.65}
                />
              </>
            )}
            <Tooltip
              content={({ active, payload, label }) => {
                if (!active || !payload || payload.length === 0) return null;
                const val = payload[0]?.value;
                return (
                  <div className="rounded-xl border border-strong bg-elevated px-3 py-2 text-xs font-mono tabular-nums">
                    <p className="text-muted mb-1">{label}</p>
                    <p className="font-semibold text-primary">
                      Desv:{' '}
                      {val === null || val === undefined
                        ? `— (borde sin ${pmcName})`
                        : `${Number(val) >= 0 ? '+' : ''}${Number(val).toLocaleString('es-ES')}`}
                    </p>
                  </div>
                );
              }}
            />
            <Area
              type="monotone"
              dataKey="deviation"
              stroke="var(--accent)"
              strokeWidth={2}
              fill="url(#devFill)"
              dot={{ r: 2.5, fill: 'var(--accent)' }}
              connectNulls={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-muted tabular-nums">
        <span>Línea central = 0 · Bandas punteadas = ±1σ (±{sigma})</span>
        <span>
          Valores fuera de ±1.5σ sugieren choques irregulares o picos estacionales intensos
        </span>
      </div>
    </section>
  );
}
