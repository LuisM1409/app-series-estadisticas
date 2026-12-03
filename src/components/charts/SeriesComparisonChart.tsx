import { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  MovingAverageOrder,
  MovingAverageResult,
  PatternDiagnosis,
  SeriesPatternClassification,
  TimeSeriesDataset,
} from '../../engine/types.ts';
import { getMovingAverageSeriesView } from '../../engine/movingAverages.ts';
import { classifyMovingAverageSeries, getDominantPattern } from '../../engine/statistics.ts';
import { ORDER_COLORS, PeriodFilterBar } from '../common/PeriodFilterBar.tsx';

interface SeriesComparisonChartProps {
  dataset: TimeSeriesDataset;
  maResult: MovingAverageResult;
  diagnosis: PatternDiagnosis;
  selectedOrders: MovingAverageOrder[];
  onToggleOrder: (order: MovingAverageOrder) => void;
}

type ChartMaMode = 'pms' | 'pmc' | 'both';

interface SeriesClassificationBadge {
  key: string;
  name: string;
  color: string;
  classification: SeriesPatternClassification | null;
}

interface ChartDatum {
  label: string;
  original: number | null;
  trend: number | null;
  pms3: number | null;
  pms4: number | null;
  pms5: number | null;
  pms6: number | null;
  pmc3: number | null;
  pmc4: number | null;
  pmc5: number | null;
  pmc6: number | null;
  forecast3?: number | null;
  forecast4?: number | null;
  forecast5?: number | null;
  forecast6?: number | null;
}

function formatPmcName(order: MovingAverageOrder): string {
  return order % 2 === 0 ? `PMC(${order}) simple` : `PMC(${order})`;
}

export function SeriesComparisonChart({
  dataset,
  maResult,
  diagnosis,
  selectedOrders,
  onToggleOrder,
}: SeriesComparisonChartProps) {
  const [maMode, setMaMode] = useState<ChartMaMode>('pms');
  const [showTrend, setShowTrend] = useState<boolean>(true);
  const [showForecast, setShowForecast] = useState<boolean>(true);

  const sortedOrders = [...selectedOrders].sort((a, b) => a - b);
  const forecastOrders = sortedOrders.filter((order) => order % 2 === 1);
  const pmsSeries = {
    3: getMovingAverageSeriesView(maResult, 'pms', 3),
    4: getMovingAverageSeriesView(maResult, 'pms', 4),
    5: getMovingAverageSeriesView(maResult, 'pms', 5),
    6: getMovingAverageSeriesView(maResult, 'pms', 6),
  };
  const pmcSeries = {
    3: getMovingAverageSeriesView(maResult, 'pmc', 3),
    4: getMovingAverageSeriesView(maResult, 'pmc', 4),
    5: getMovingAverageSeriesView(maResult, 'pmc', 5),
    6: getMovingAverageSeriesView(maResult, 'pmc', 6),
  };

  const seriesClassifications = useMemo<SeriesClassificationBadge[]>(() => {
    const badges: SeriesClassificationBadge[] = [
      {
        key: 'original',
        name: 'Serie Y_t',
        color: 'var(--series-raw)',
        classification: getDominantPattern(diagnosis),
      },
    ];

    for (const order of [...selectedOrders].sort((a, b) => a - b)) {
      if (maMode === 'pms' || maMode === 'both') {
        badges.push({
          key: `pms-${order}`,
          name: `PMS(${order})`,
          color: ORDER_COLORS[order],
          classification: classifyMovingAverageSeries(dataset, maResult, 'pms', order),
        });
      }
      if (maMode === 'pmc' || maMode === 'both') {
        badges.push({
          key: `pmc-${order}`,
          name: formatPmcName(order),
          color: ORDER_COLORS[order],
          classification: classifyMovingAverageSeries(dataset, maResult, 'pmc', order),
        });
      }
    }

    return badges;
  }, [dataset, diagnosis, maMode, maResult, selectedOrders]);

  const data: ChartDatum[] = maResult.rows.map((row, idx) => {
    const isLast = idx === maResult.rows.length - 1;
    return {
      label: row.label,
      original: row.value,
      trend: row.trend,
      pms3: pmsSeries[3].rows[idx].value,
      pms4: pmsSeries[4].rows[idx].value,
      pms5: pmsSeries[5].rows[idx].value,
      pms6: pmsSeries[6].rows[idx].value,
      pmc3: pmcSeries[3].rows[idx].value,
      pmc4: pmcSeries[4].rows[idx].value,
      pmc5: pmcSeries[5].rows[idx].value,
      pmc6: pmcSeries[6].rows[idx].value,
      forecast3: isLast ? row.smaEnd[3] : null,
      forecast4: isLast ? row.smaEnd[4] : null,
      forecast5: isLast ? row.smaEnd[5] : null,
      forecast6: isLast ? row.smaEnd[6] : null,
    };
  });

  if (showForecast && forecastOrders.length > 0 && maMode !== 'pmc' && maResult.rows.length > 0) {
    data.push({
      label: maResult.nextForecastLabel.replace(' (Pron.)', '*'),
      original: null,
      trend: null,
      pms3: null,
      pms4: null,
      pms5: null,
      pms6: null,
      pmc3: null,
      pmc4: null,
      pmc5: null,
      pmc6: null,
      forecast3: maResult.accuracy[3].nextForecast,
      forecast4: maResult.accuracy[4].nextForecast,
      forecast5: maResult.accuracy[5].nextForecast,
      forecast6: maResult.accuracy[6].nextForecast,
    });
  }

  return (
    <section className="hard-edge-card rounded-2xl p-4 sm:p-6 space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base sm:text-lg font-semibold text-primary">
            Serie original vs. Promedios móviles
          </h2>
          <p className="font-mono text-xs text-muted">
            {dataset.title} ({dataset.unit}) · PMS/PMC pares comparten la serie simple alineada; pronóstico solo en órdenes impares
          </p>
        </div>

        {/* Chart MA Mode */}
        <div className="inline-flex rounded-xl border border-subtle bg-surface p-1 self-start sm:self-auto">
          {(
            [
              { id: 'pms', label: 'PMS' },
              { id: 'pmc', label: 'PMC' },
              { id: 'both', label: 'Ambos' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setMaMode(item.id)}
              className={`interactive-control rounded-lg px-2.5 py-1 text-xs font-semibold ${
                maMode === item.id
                  ? 'bg-elevated text-primary border border-strong'
                  : 'text-muted hover:text-primary border border-transparent'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-3 border-y border-subtle py-3 sm:flex-row sm:items-center sm:justify-between">
        <PeriodFilterBar
          selectedOrders={selectedOrders}
          onToggleOrder={onToggleOrder}
          label="Curvas:"
        />

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="inline-flex items-center gap-1.5 text-muted cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showTrend}
              onChange={(e) => setShowTrend(e.target.checked)}
              className="h-3.5 w-3.5 rounded accent-[var(--accent)]"
            />
            <span>Tendencia OLS</span>
          </label>
          {maMode !== 'pmc' && forecastOrders.length > 0 && (
            <label className="inline-flex items-center gap-1.5 text-muted cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showForecast}
                onChange={(e) => setShowForecast(e.target.checked)}
                className="h-3.5 w-3.5 rounded accent-[var(--accent)]"
              />
              <span>Pronóstico t+1 (impares)</span>
            </label>
          )}
        </div>
      </div>

      {/* Chart Area */}
      <div className="h-72 sm:h-80 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 10, right: 12, left: -12, bottom: 4 }}>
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
              domain={['auto', 'auto']}
            />
            <Tooltip
              content={({ active, payload, label }) => {
                if (!active || !payload || payload.length === 0) return null;
                return (
                  <div className="rounded-xl border border-strong bg-elevated px-3 py-2.5 text-xs">
                    <p className="font-mono font-semibold text-primary mb-1.5 border-b border-subtle pb-1">
                      {label}
                    </p>
                    <div className="space-y-1 font-mono tabular-nums">
                      {payload.map((entry) => {
                        if (entry.value === null || entry.value === undefined) return null;
                        return (
                          <div key={String(entry.dataKey)} className="flex items-center justify-between gap-4">
                            <span className="flex items-center gap-1.5 text-muted">
                              <span
                                className="h-2 w-2 rounded-full"
                                style={{ backgroundColor: entry.color }}
                              />
                              {entry.name}
                            </span>
                            <span className="font-semibold text-primary">
                              {Number(entry.value).toLocaleString('es-ES', {
                                maximumFractionDigits: 2,
                              })}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              }}
            />

            <Line
              type="monotone"
              dataKey="original"
              name="Serie Y_t"
              stroke="var(--series-raw)"
              strokeWidth={2.4}
              dot={{ r: 3, strokeWidth: 1.5, fill: 'var(--bg-elevated)' }}
              activeDot={{ r: 5 }}
              connectNulls={false}
            />

            {showTrend && (
              <Line
                type="linear"
                dataKey="trend"
                name="Tendencia OLS"
                stroke="var(--series-trend)"
                strokeWidth={1.6}
                strokeDasharray="6 4"
                dot={false}
              />
            )}

            {(maMode === 'pms' || maMode === 'both') &&
              sortedOrders.map((order) => (
                <Line
                  key={`line-pms-${order}`}
                  type="monotone"
                  dataKey={`pms${order}`}
                  name={`PMS(${order})`}
                  stroke={ORDER_COLORS[order]}
                  strokeWidth={2}
                  dot={false}
                  connectNulls={false}
                />
              ))}

            {(maMode === 'pms' || maMode === 'both') &&
              showForecast &&
              forecastOrders.map((order) => (
                <Line
                  key={`line-fc-${order}`}
                  type="linear"
                  dataKey={`forecast${order}`}
                  name={`Pron. PMS(${order})`}
                  stroke={ORDER_COLORS[order]}
                  strokeWidth={2}
                  strokeDasharray="3 3"
                  dot={{ r: 4, fill: ORDER_COLORS[order] }}
                  connectNulls={false}
                />
              ))}

            {(maMode === 'pmc' || maMode === 'both') &&
              sortedOrders.map((order) => (
                <Line
                  key={`line-pmc-${order}`}
                  type="monotone"
                  dataKey={`pmc${order}`}
                  name={formatPmcName(order)}
                  stroke={ORDER_COLORS[order]}
                  strokeWidth={2}
                  strokeDasharray={maMode === 'both' ? '5 3' : undefined}
                  dot={false}
                  connectNulls={false}
                />
              ))}
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Compact Legend */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 font-mono text-[11px] text-muted">
        <span className="inline-flex items-center gap-1.5 text-primary">
          <span className="h-0.5 w-4 bg-[var(--series-raw)]" />
          Original Y_t
        </span>
        {showTrend && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 border-b-2 border-dashed border-[var(--series-trend)]" />
            Tendencia OLS
          </span>
        )}
        {sortedOrders.map((order) => (
          <span key={`leg-${order}`} className="inline-flex items-center gap-1.5">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: ORDER_COLORS[order] }}
            />
            {maMode === 'both'
              ? `PMS / ${formatPmcName(order)}`
              : maMode === 'pmc'
                ? formatPmcName(order)
                : `PMS(${order})`}
          </span>
        ))}
      </div>

      {/* Classification badges keep the exact color of each active series */}
      <div className="space-y-2 border-t border-subtle pt-3">
        <span className="block font-mono text-[10px] uppercase tracking-wider text-muted">
          Clasificación por serie activa
        </span>
        <div className="flex flex-wrap gap-2">
          {seriesClassifications.map((badge) => (
            <span
              key={badge.key}
              className="inline-flex items-center gap-2 rounded-lg border bg-surface px-2.5 py-1.5 font-mono text-[11px]"
              style={{ borderColor: badge.color }}
            >
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: badge.color }}
              />
              <span className="text-muted">{badge.name}</span>
              <span className="font-semibold" style={{ color: badge.color }}>
                {badge.classification ? badge.classification.label : 'Sin datos'}
              </span>
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
