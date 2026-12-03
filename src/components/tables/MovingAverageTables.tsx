import { useState } from 'react';
import { ChevronDown, ChevronUp, Info } from 'lucide-react';
import {
  MovingAverageOrder,
  MovingAverageResult,
  TimeSeriesDataset,
} from '../../engine/types.ts';
import { getMovingAverageSeriesView } from '../../engine/movingAverages.ts';
import { ORDER_COLORS, PeriodFilterBar } from '../common/PeriodFilterBar.tsx';

interface MovingAverageTablesProps {
  dataset: TimeSeriesDataset;
  maResult: MovingAverageResult;
  selectedOrders: MovingAverageOrder[];
  onToggleOrder: (order: MovingAverageOrder) => void;
}

type TableMode = 'pms' | 'pmc';
type PmsAlignment = 'end' | 'forecast';

function formatCell(val: number | null, decimals = 2): string {
  if (val === null || !Number.isFinite(val)) return '—';
  return val.toLocaleString('es-ES', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function formatRaw(val: number): string {
  return val.toLocaleString('es-ES', {
    maximumFractionDigits: 2,
  });
}

function formatPmcName(order: MovingAverageOrder): string {
  return order % 2 === 0 ? `PMC(${order}) simple` : `PMC(${order})`;
}

export function MovingAverageTables({
  dataset,
  maResult,
  selectedOrders,
  onToggleOrder,
}: MovingAverageTablesProps) {
  const [tableMode, setTableMode] = useState<TableMode>('pms');
  const [pmsAlignment, setPmsAlignment] = useState<PmsAlignment>('end');
  const [showDeviations, setShowDeviations] = useState<boolean>(true);
  const [showEvenWindows, setShowEvenWindows] = useState<boolean>(false);

  const sortedOrders = [...selectedOrders].sort((a, b) => a - b);
  const hasEvenSelected = sortedOrders.includes(4) || sortedOrders.includes(6);
  const hasOddSelected = sortedOrders.some((order) => order % 2 === 1);
  const pmsViews = new Map(
    sortedOrders.map((order) => [order, getMovingAverageSeriesView(maResult, 'pms', order)]),
  );
  const pmcViews = new Map(
    sortedOrders.map((order) => [order, getMovingAverageSeriesView(maResult, 'pmc', order)]),
  );

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <section className="hard-edge-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-lg font-bold text-primary sm:text-xl">
              Tablas de Promedios Móviles
            </h1>
            <p className="font-mono text-xs text-muted tabular-nums">
              {dataset.title} · {maResult.rows.length} periodos ({dataset.unit})
            </p>
          </div>

          {/* PMS vs PMC Mode Switch */}
          <div className="inline-flex rounded-xl border border-subtle bg-surface p-1 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setTableMode('pms')}
              className={`interactive-control rounded-lg px-3 py-1.5 text-xs font-semibold ${
                tableMode === 'pms'
                  ? 'bg-elevated text-primary border border-strong'
                  : 'text-muted hover:text-primary border border-transparent'
              }`}
            >
              Simples (PMS)
            </button>
            <button
              type="button"
              onClick={() => setTableMode('pmc')}
              className={`interactive-control rounded-lg px-3 py-1.5 text-xs font-semibold ${
                tableMode === 'pmc'
                  ? 'bg-elevated text-primary border border-strong'
                  : 'text-muted hover:text-primary border border-transparent'
              }`}
            >
              Centrados (PMC)
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-subtle pt-3 sm:flex-row sm:items-center sm:justify-between">
          <PeriodFilterBar
            selectedOrders={selectedOrders}
            onToggleOrder={onToggleOrder}
          />

          {tableMode === 'pms' && hasOddSelected ? (
            <div className="inline-flex items-center gap-1 rounded-xl border border-subtle bg-surface p-1 self-start">
              <button
                type="button"
                onClick={() => setPmsAlignment('end')}
                className={`interactive-control rounded-lg px-2.5 py-1 font-mono text-[11px] ${
                  pmsAlignment === 'end'
                    ? 'bg-elevated text-accent border border-strong'
                    : 'text-muted hover:text-primary border border-transparent'
                }`}
              >
                Al final (t)
              </button>
              <button
                type="button"
                onClick={() => setPmsAlignment('forecast')}
                className={`interactive-control rounded-lg px-2.5 py-1 font-mono text-[11px] ${
                  pmsAlignment === 'forecast'
                    ? 'bg-elevated text-accent border border-strong'
                    : 'text-muted hover:text-primary border border-transparent'
                }`}
              >
                Pronóstico (Ŷ_t)
              </button>
            </div>
          ) : tableMode === 'pms' ? (
            <span className="font-mono text-[11px] text-muted">
              k pares: PMS y PMC comparten valores y filas
            </span>
          ) : (
            <label className="inline-flex items-center gap-2 text-xs text-muted cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showDeviations}
                onChange={(e) => setShowDeviations(e.target.checked)}
                className="h-4 w-4 rounded border-strong accent-[var(--accent)]"
              />
              <span>Mostrar desviación (Y_t − PMC)</span>
            </label>
          )}
        </div>

        <div className="flex items-start gap-2 rounded-xl border border-subtle bg-surface px-3 py-2.5 text-xs text-muted">
          <Info className="h-4 w-4 shrink-0 text-accent mt-0.5" strokeWidth={1.5} />
          {tableMode === 'pms' ? (
            <p>
              {pmsAlignment === 'end'
                ? 'PMS alineado al final (t): en \u00f3rdenes impares promedia las \u00faltimas k observaciones hasta t. En \u00f3rdenes pares (4, 6), PMS usa la misma serie simple alineada y las mismas filas que PMC.'
                : 'PMS desfasado a pron\u00f3stico (\u0176_t): aplica solo a \u00f3rdenes impares. En \u00f3rdenes pares (4, 6), PMS conserva la serie simple alineada compartida con PMC.'}
            </p>
          ) : (
            <p>
              PMC alineado: en órdenes impares (3, 5) se alinea directo al centro de la ventana. En órdenes pares (4, 6) se usa un único promedio simple de k datos consecutivos y se conserva la fila donde antes se mostraba PMC(k); ya no se aplica doble promedio (2×k).
            </p>
          )}
        </div>
      </section>

      {sortedOrders.length === 0 ? (
        <div className="hard-edge-card rounded-2xl p-6 text-center space-y-2">
          <p className="text-sm font-medium text-primary">
            No hay periodos activos seleccionados
          </p>
          <p className="text-xs text-muted">
            Activa al menos uno de los botones (k = 3, 4, 5 o 6) para visualizar los promedios móviles.
          </p>
        </div>
      ) : (
        <>
          {/* Horizontally Scrollable Table */}
          <div className="hard-edge-card rounded-2xl overflow-hidden">
            <div
              data-lenis-prevent
              className="overflow-x-auto overscroll-x-contain"
            >
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-subtle bg-subtle/60 font-mono text-[11px] uppercase tracking-wider text-muted">
                    <th className="sticky left-0 z-20 bg-elevated px-3 py-3 border-r border-subtle whitespace-nowrap">
                      # · Periodo
                    </th>
                    <th className="sticky left-[108px] sm:left-[126px] z-20 bg-elevated px-3 py-3 border-r border-strong text-right whitespace-nowrap">
                      Y_t ({dataset.unit})
                    </th>
                    {tableMode === 'pms'
                      ? sortedOrders.map((order) => (
                          <th
                            key={`h-pms-${order}`}
                            className="px-4 py-3 text-right whitespace-nowrap"
                          >
                            <span className="inline-flex flex-col items-end gap-0.5">
                              <span className="inline-flex items-center gap-1.5">
                                <span
                                  className="h-2 w-2 rounded-full"
                                  style={{ backgroundColor: ORDER_COLORS[order] }}
                                />
                                PMS({order})
                              </span>
                              <span className="text-[9px] font-normal normal-case tracking-normal text-muted">
                                {pmsViews.get(order)?.valueCount ?? 0} valores
                              </span>
                            </span>
                          </th>
                        ))
                      : sortedOrders.flatMap((order) => {
                          const cols = [
                            <th
                              key={`h-pmc-${order}`}
                              className="px-4 py-3 text-right whitespace-nowrap"
                            >
                              <span className="inline-flex flex-col items-end gap-0.5">
                                <span className="inline-flex items-center gap-1.5">
                                  <span
                                    className="h-2 w-2 rounded-full"
                                    style={{ backgroundColor: ORDER_COLORS[order] }}
                                  />
                                  {formatPmcName(order)}
                                </span>
                                <span className="text-[9px] font-normal normal-case tracking-normal text-muted">
                                  {pmcViews.get(order)?.valueCount ?? 0} valores
                                </span>
                              </span>
                            </th>,
                          ];
                          if (showDeviations) {
                            cols.push(
                              <th
                                key={`h-dev-${order}`}
                                className="px-3 py-3 text-right whitespace-nowrap text-muted/80"
                              >
                                Y−{formatPmcName(order)}
                              </th>,
                            );
                          }
                          return cols;
                        })}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] font-mono text-xs tabular-nums">
                  {maResult.rows.map((row) => (
                    <tr
                      key={row.index}
                      className="hover:bg-subtle/40 transition-colors duration-150"
                    >
                      <td className="sticky left-0 z-10 bg-elevated px-3 py-2.5 border-r border-subtle whitespace-nowrap font-sans font-medium text-primary w-[108px] sm:w-[126px] max-w-[126px] truncate">
                        <span className="font-mono text-[10px] text-muted mr-1.5">
                          {String(row.periodNumber).padStart(2, '0')}
                        </span>
                        {row.label}
                      </td>
                      <td className="sticky left-[108px] sm:left-[126px] z-10 bg-elevated px-3 py-2.5 border-r border-strong text-right font-semibold text-primary whitespace-nowrap">
                        {formatRaw(row.value)}
                      </td>

                      {tableMode === 'pms'
                        ? sortedOrders.map((order) => {
                            const isEven = order % 2 === 0;
                            const val =
                              pmsAlignment === 'end' || isEven
                                ? (pmsViews.get(order)?.rows[row.index].value ?? null)
                                : row.smaForecast[order];
                            return (
                              <td
                                key={`c-pms-${row.index}-${order}`}
                                className={`px-4 py-2.5 text-right whitespace-nowrap ${
                                  val === null ? 'text-muted/40' : 'text-primary'
                                }`}
                              >
                                {formatCell(val)}
                              </td>
                            );
                          })
                        : sortedOrders.flatMap((order) => {
                            const val = pmcViews.get(order)?.rows[row.index].value ?? null;
                            const dev = val !== null ? row.value - val : null;
                            const cells = [
                              <td
                                key={`c-pmc-${row.index}-${order}`}
                                className={`px-4 py-2.5 text-right whitespace-nowrap ${
                                  val === null ? 'text-muted/40' : 'text-primary'
                                }`}
                              >
                                {formatCell(val)}
                              </td>,
                            ];
                            if (showDeviations) {
                              cells.push(
                                <td
                                  key={`c-dev-${row.index}-${order}`}
                                  className="px-3 py-2.5 text-right whitespace-nowrap"
                                  style={{
                                    color:
                                      dev === null
                                        ? 'var(--text-muted)'
                                        : dev >= 0
                                          ? 'var(--status-high-fg)'
                                          : 'var(--status-danger-fg)',
                                    opacity: dev === null ? 0.4 : 1,
                                  }}
                                >
                                  {dev === null
                                    ? '—'
                                    : `${dev >= 0 ? '+' : ''}${formatCell(dev)}`}
                                </td>,
                              );
                            }
                            return cells;
                          })}
                    </tr>
                  ))}

                  {/* Next-period Forecast Row for PMS */}
                  {tableMode === 'pms' && hasOddSelected && (
                    <tr
                      className="border-t-2 border-strong font-semibold"
                      style={{ backgroundColor: 'var(--accent-soft)' }}
                    >
                      <td className="sticky left-0 z-10 bg-elevated px-3 py-3 border-r border-subtle whitespace-nowrap font-sans text-accent">
                        {maResult.nextForecastLabel}
                      </td>
                      <td className="sticky left-[108px] sm:left-[126px] z-10 bg-elevated px-3 py-3 border-r border-strong text-right text-muted whitespace-nowrap">
                        Pron.
                      </td>
                      {sortedOrders.map((order) => {
                        const isEven = order % 2 === 0;
                        return (
                          <td
                            key={`forecast-${order}`}
                            className={`px-4 py-3 text-right whitespace-nowrap ${
                              isEven ? 'text-muted/40' : 'text-accent'
                            }`}
                          >
                            {isEven ? '—' : formatCell(maResult.accuracy[order].nextForecast)}
                          </td>
                        );
                      })}
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* PMS Error Metrics Cards */}
          {tableMode === 'pms' && hasOddSelected && (
            <section aria-label="Métricas de precisión del pronóstico" className="space-y-3">
              <h2 className="font-mono text-[11px] uppercase tracking-wider text-muted">
                Precisión de pronóstico 1 paso · órdenes impares
              </h2>
              <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
                {sortedOrders.filter((order) => order % 2 === 1).map((order) => {
                  const metrics = maResult.accuracy[order];
                  return (
                    <div key={`acc-${order}`} className="hard-edge-card rounded-2xl p-4 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-primary">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: ORDER_COLORS[order] }}
                          />
                          PMS({order})
                        </span>
                        <span className="font-mono text-[10px] text-muted tabular-nums">
                          n={metrics.sampleCount} eval.
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 font-mono text-xs tabular-nums">
                        <div>
                          <span className="block text-[10px] text-muted">Pron. t+1</span>
                          <span className="font-semibold text-accent">
                            {formatCell(metrics.nextForecast)}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[10px] text-muted">MAPE</span>
                          <span className="font-semibold text-primary">
                            {metrics.mape !== null ? `${metrics.mape}%` : 'N/D'}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[10px] text-muted">MAD</span>
                          <span className="text-primary">{formatCell(metrics.mad)}</span>
                        </div>
                        <div>
                          <span className="block text-[10px] text-muted">MSE</span>
                          <span className="text-primary">{formatCell(metrics.mse)}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Simple aligned-window drawer for even PMC */}
          {tableMode === 'pmc' && hasEvenSelected && (
            <section className="hard-edge-card rounded-2xl overflow-hidden">
              <button
                type="button"
                aria-expanded={showEvenWindows}
                onClick={() => setShowEvenWindows((prev) => !prev)}
                className="interactive-control flex w-full items-center justify-between px-4 py-3.5 text-left hover:bg-subtle/40"
              >
                <div>
                  <span className="text-xs sm:text-sm font-semibold text-primary">
                    Ventanas simples alineadas de PMC (órdenes pares 4 y 6)
                  </span>
                  <p className="text-[11px] text-muted">
                    Cada valor es una sola media de k datos consecutivos. Se muestra en la misma fila que antes ocupaba PMC(k), sin promediar dos medias.
                  </p>
                </div>
                {showEvenWindows ? (
                  <ChevronUp className="h-4 w-4 text-muted shrink-0" strokeWidth={1.5} />
                ) : (
                  <ChevronDown className="h-4 w-4 text-muted shrink-0" strokeWidth={1.5} />
                )}
              </button>

              {showEvenWindows && (
                <div className="border-t border-subtle p-4 grid gap-4 md:grid-cols-2">
                  {([4, 6] as const)
                    .filter((k) => sortedOrders.includes(k))
                    .map((k) => {
                      const items = maResult.intermediateEvenMAs[k];
                      const series = pmcViews.get(k);
                      const windowsByPosition = new Map(
                        items.map((item) => [item.centerPosition, item]),
                      );
                      const valueCount = series?.valueCount ?? 0;
                      return (
                        <div key={`inter-${k}`} className="space-y-2">
                          <h3 className="font-mono text-xs font-semibold text-primary">
                            {formatPmcName(k)} · {maResult.rows.length} filas ({valueCount} valores)
                          </h3>
                          <div
                            data-lenis-prevent
                            className="max-h-56 overflow-y-auto rounded-xl border border-subtle bg-surface divide-y divide-[var(--border-subtle)] font-mono text-xs tabular-nums"
                          >
                            {(series?.rows ?? []).map((row) => {
                              const window = windowsByPosition.get(row.periodNumber);
                              const value = row.value;
                              return (
                                <div
                                  key={row.periodNumber}
                                  className="flex items-center justify-between gap-2 px-3 py-2"
                                >
                                  <span className={value === null ? 'text-muted/50' : 'text-muted'}>
                                    fila {row.periodNumber} · {window ? window.spanLabel : 'sin ventana'}
                                  </span>
                                  <span
                                    className={
                                      value === null
                                        ? 'font-semibold text-muted/40'
                                        : 'font-semibold text-primary'
                                    }
                                  >
                                    {formatCell(value)}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
