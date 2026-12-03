import { Plus, RotateCcw, Trash2, CheckCircle2, AlertCircle } from 'lucide-react';
import { PeriodType, TimeSeriesDataset } from '../../engine/types.ts';

interface EditableSeriesPanelProps {
  draft: TimeSeriesDataset;
  onChange: (next: TimeSeriesDataset) => void;
  onCalculate: () => void;
  onResetToOriginal?: () => void;
  canReset: boolean;
  isDirty: boolean;
  isCalculating: boolean;
  sourceLabel: string;
}

const PERIOD_OPTIONS: Array<{ value: PeriodType; label: string }> = [
  { value: 'mes', label: 'Mensual' },
  { value: 'trimestre', label: 'Trimestral' },
  { value: 'semana', label: 'Semanal' },
  { value: 'dia', label: 'Diario' },
  { value: 'anio', label: 'Anual' },
  { value: 'periodo', label: 'Periodo genérico' },
];

export function EditableSeriesPanel({
  draft,
  onChange,
  onCalculate,
  onResetToOriginal,
  canReset,
  isDirty,
  isCalculating,
  sourceLabel,
}: EditableSeriesPanelProps) {
  const validRows = draft.points.every(
    (p) => p.label.trim().length > 0 && Number.isFinite(p.value),
  );
  const hasEnoughPoints = draft.points.length >= 3;

  const updatePoint = (id: string, patch: { label?: string; value?: number }) => {
    onChange({
      ...draft,
      points: draft.points.map((pt) => (pt.id === id ? { ...pt, ...patch } : pt)),
    });
  };

  const addPoint = () => {
    const nextIndex = draft.points.length + 1;
    onChange({
      ...draft,
      points: [
        ...draft.points,
        {
          id: `manual-${Date.now()}-${nextIndex}`,
          label: `P${nextIndex}`,
          value: draft.points[draft.points.length - 1]?.value ?? 0,
        },
      ],
    });
  };

  const removePoint = (id: string) => {
    if (draft.points.length <= 3) return;
    onChange({
      ...draft,
      points: draft.points.filter((pt) => pt.id !== id),
    });
  };

  return (
    <section
      aria-label="Edición de datos extraídos"
      className="hard-edge-card rounded-2xl p-4 sm:p-6 space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider text-accent">
              Datos listos para revisar
            </span>
            <span className="rounded-full border border-subtle bg-subtle px-2 py-0.5 font-mono text-[10px] text-muted">
              {sourceLabel}
            </span>
            {isDirty ? (
              <span
                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px]"
                style={{
                  backgroundColor: 'var(--status-mod-bg)',
                  color: 'var(--status-mod-fg)',
                }}
              >
                <AlertCircle className="h-3 w-3" strokeWidth={1.5} />
                Pendiente de calcular
              </span>
            ) : (
              <span
                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px]"
                style={{
                  backgroundColor: 'var(--status-high-bg)',
                  color: 'var(--status-high-fg)',
                }}
              >
                <CheckCircle2 className="h-3 w-3" strokeWidth={1.5} />
                Calculado
              </span>
            )}
          </div>
          <p className="text-xs text-muted">
            Edita el título, unidad, etiquetas o valores antes de generar tablas, gráficas y diagnóstico.
          </p>
        </div>

        {canReset && onResetToOriginal && (
          <button
            type="button"
            onClick={onResetToOriginal}
            className="interactive-control inline-flex items-center gap-1.5 rounded-xl border border-subtle bg-surface px-3 py-1.5 text-xs font-medium text-muted hover:border-strong hover:text-primary"
          >
            <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
            Restaurar originales
          </button>
        )}
      </div>

      {draft.warnings && draft.warnings.length > 0 && (
        <div
          className="rounded-xl border border-subtle px-3.5 py-2.5 text-xs space-y-1"
          style={{ backgroundColor: 'var(--status-mod-bg)', color: 'var(--status-mod-fg)' }}
        >
          {draft.warnings.map((warn, idx) => (
            <p key={idx}>• {warn}</p>
          ))}
        </div>
      )}

      {/* Metadata fields */}
      <div className="grid gap-3 sm:grid-cols-12">
        <label className="sm:col-span-6 space-y-1">
          <span className="block font-mono text-[11px] uppercase tracking-wider text-muted">
            Título del análisis
          </span>
          <input
            type="text"
            value={draft.title}
            onChange={(e) => onChange({ ...draft, title: e.target.value })}
            placeholder="Ej. Ventas mensuales de monitores gamer"
            className="interactive-control w-full rounded-xl border border-subtle bg-surface px-3 py-2 text-sm text-primary focus:border-accent focus:outline-none"
          />
        </label>

        <label className="sm:col-span-3 space-y-1">
          <span className="block font-mono text-[11px] uppercase tracking-wider text-muted">
            Unidad
          </span>
          <input
            type="text"
            value={draft.unit}
            onChange={(e) => onChange({ ...draft, unit: e.target.value })}
            placeholder="unidades, MWh..."
            className="interactive-control w-full rounded-xl border border-subtle bg-surface px-3 py-2 text-sm text-primary focus:border-accent focus:outline-none"
          />
        </label>

        <label className="sm:col-span-3 space-y-1">
          <span className="block font-mono text-[11px] uppercase tracking-wider text-muted">
            Frecuencia
          </span>
          <select
            value={draft.periodType}
            onChange={(e) => onChange({ ...draft, periodType: e.target.value as PeriodType })}
            className="interactive-control w-full rounded-xl border border-subtle bg-surface px-3 py-2 text-sm text-primary focus:border-accent focus:outline-none"
          >
            {PERIOD_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Points editor */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[11px] uppercase tracking-wider text-muted tabular-nums">
            Observaciones ({draft.points.length})
          </span>
          <button
            type="button"
            onClick={addPoint}
            className="interactive-control inline-flex items-center gap-1 rounded-lg border border-subtle bg-surface px-2.5 py-1 text-xs font-medium text-primary hover:border-strong"
          >
            <Plus className="h-3.5 w-3.5 text-accent" strokeWidth={1.5} />
            Añadir periodo
          </button>
        </div>

        <div
          data-lenis-prevent
          className="max-h-72 overflow-y-auto rounded-xl border border-subtle bg-surface divide-y divide-[var(--border-subtle)]"
        >
          {draft.points.map((point, idx) => (
            <div key={point.id} className="grid grid-cols-12 items-center gap-2 px-3 py-2">
              <span className="col-span-1 font-mono text-[11px] text-muted tabular-nums">
                {idx + 1}
              </span>
              <div className="col-span-5">
                <input
                  type="text"
                  aria-label={`Etiqueta del periodo ${idx + 1}`}
                  value={point.label}
                  onChange={(e) => updatePoint(point.id, { label: e.target.value })}
                  className="interactive-control w-full rounded-lg border border-transparent bg-elevated px-2.5 py-1.5 text-xs sm:text-sm text-primary focus:border-accent focus:outline-none"
                />
              </div>
              <div className="col-span-5">
                <input
                  type="number"
                  step="any"
                  aria-label={`Valor numérico del periodo ${idx + 1}`}
                  value={Number.isFinite(point.value) ? point.value : ''}
                  onChange={(e) => {
                    const num = e.target.value === '' ? Number.NaN : Number(e.target.value);
                    updatePoint(point.id, { value: num });
                  }}
                  className="interactive-control w-full rounded-lg border border-transparent bg-elevated px-2.5 py-1.5 text-right font-mono text-xs sm:text-sm tabular-nums text-primary focus:border-accent focus:outline-none"
                />
              </div>
              <div className="col-span-1 flex justify-end">
                <button
                  type="button"
                  onClick={() => removePoint(point.id)}
                  disabled={draft.points.length <= 3}
                  aria-label={`Eliminar periodo ${point.label}`}
                  className="interactive-control rounded-lg p-1.5 text-muted hover:text-rose-400 disabled:opacity-30"
                >
                  <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <p className="text-[11px] text-muted">
          {!hasEnoughPoints
            ? 'Se necesitan mínimo 3 periodos.'
            : !validRows
              ? 'Revisa que todas las etiquetas y valores sean válidos.'
              : 'Se calcularán PMS y PMC para periodos 3, 4, 5 y 6.'}
        </p>

        <button
          type="button"
          onClick={onCalculate}
          disabled={!validRows || !hasEnoughPoints || isCalculating || !draft.title.trim()}
          className="interactive-control w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold disabled:opacity-45"
          style={{
            backgroundColor: 'var(--accent)',
            color: 'var(--accent-contrast)',
          }}
        >
          {isCalculating
            ? 'Calculando diagnóstico…'
            : isDirty
              ? 'Calcular promedios y diagnóstico'
              : 'Recalcular análisis y diagnóstico IA'}
        </button>
      </div>
    </section>
  );
}
