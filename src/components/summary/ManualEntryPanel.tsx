import { useMemo, useState } from 'react';
import { AlertTriangle, Calculator, Info, PenLine, WifiOff } from 'lucide-react';
import { parseManualSeriesInput } from '../../engine/manualSeries.ts';
import {
  MovingAverageOrder,
  PeriodType,
  TimeSeriesDataset,
} from '../../engine/types.ts';
import { PeriodFilterBar } from '../common/PeriodFilterBar.tsx';

interface ManualEntryPanelProps {
  initialDataset: TimeSeriesDataset | null;
  initialOrders: MovingAverageOrder[];
  isCalculating: boolean;
  onSubmit: (dataset: TimeSeriesDataset, orders: MovingAverageOrder[]) => void;
}

const PERIOD_OPTIONS: Array<{ value: PeriodType; label: string }> = [
  { value: 'mes', label: 'Mensual' },
  { value: 'trimestre', label: 'Trimestral' },
  { value: 'semana', label: 'Semanal' },
  { value: 'dia', label: 'Diario' },
  { value: 'anio', label: 'Anual' },
  { value: 'periodo', label: 'Periodo genérico' },
];

export function ManualEntryPanel({
  initialDataset,
  initialOrders,
  isCalculating,
  onSubmit,
}: ManualEntryPanelProps) {
  const [title, setTitle] = useState(initialDataset?.title ?? 'Serie manual');
  const [unit, setUnit] = useState(initialDataset?.unit ?? 'unidades');
  const [periodType, setPeriodType] = useState<PeriodType>(initialDataset?.periodType ?? 'mes');
  const [valuesText, setValuesText] = useState(
    initialDataset?.points.map((point) => point.value).join(', ') ?? '',
  );
  const [labelsText, setLabelsText] = useState(
    initialDataset?.points.map((point) => point.label).join(', ') ?? '',
  );
  const [selectedOrders, setSelectedOrders] = useState<MovingAverageOrder[]>(
    initialOrders.length > 0 ? initialOrders : [3, 4, 5, 6],
  );
  const [submitAttempted, setSubmitAttempted] = useState(false);

  const parsed = useMemo(
    () => parseManualSeriesInput({ title, unit, periodType, valuesText, labelsText }),
    [title, unit, periodType, valuesText, labelsText],
  );

  const hasSelectedOrder = selectedOrders.length > 0;
  const visibleErrors = submitAttempted
    ? [...parsed.errors, ...(hasSelectedOrder ? [] : ['Selecciona al menos un orden de promedio móvil.'])]
    : [];

  const toggleOrder = (order: MovingAverageOrder) => {
    setSelectedOrders((current) =>
      current.includes(order) ? current.filter((item) => item !== order) : [...current, order],
    );
  };

  const handleSubmit = () => {
    setSubmitAttempted(true);
    if (!parsed.dataset || !hasSelectedOrder) return;
    onSubmit(parsed.dataset, [...selectedOrders].sort((a, b) => a - b));
  };

  return (
    <div className='space-y-5'>
      <div
        className='flex items-start gap-3 rounded-xl border border-subtle px-3.5 py-3'
        style={{ backgroundColor: 'var(--accent-soft)' }}
      >
        <WifiOff className='mt-0.5 h-4 w-4 shrink-0 text-accent' strokeWidth={1.5} />
        <div className='space-y-0.5'>
          <p className='text-xs font-semibold text-primary'>Modo offline garantizado</p>
          <p className='text-xs leading-relaxed text-muted'>
            Estos datos no se envían a Render ni a ningún modelo de IA. Tablas, gráficas y clasificación heurística se calculan localmente.
          </p>
        </div>
      </div>

      <div className='grid gap-3 sm:grid-cols-12'>
        <label className='sm:col-span-6 space-y-1'>
          <span className='block font-mono text-[11px] uppercase tracking-wider text-muted'>
            Título de la serie
          </span>
          <input
            type='text'
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            className='interactive-control w-full rounded-xl border border-subtle bg-surface px-3 py-2 text-sm text-primary focus:border-accent focus:outline-none'
            placeholder='Ventas del curso 5.º B'
          />
        </label>

        <label className='sm:col-span-3 space-y-1'>
          <span className='block font-mono text-[11px] uppercase tracking-wider text-muted'>
            Unidad
          </span>
          <input
            type='text'
            value={unit}
            onChange={(event) => setUnit(event.target.value)}
            className='interactive-control w-full rounded-xl border border-subtle bg-surface px-3 py-2 text-sm text-primary focus:border-accent focus:outline-none'
            placeholder='unidades'
          />
        </label>

        <label className='sm:col-span-3 space-y-1'>
          <span className='block font-mono text-[11px] uppercase tracking-wider text-muted'>
            Frecuencia
          </span>
          <select
            value={periodType}
            onChange={(event) => setPeriodType(event.target.value as PeriodType)}
            className='interactive-control w-full rounded-xl border border-subtle bg-surface px-3 py-2 text-sm text-primary focus:border-accent focus:outline-none'
          >
            {PERIOD_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className='block space-y-1.5'>
        <span className='flex flex-wrap items-center justify-between gap-2'>
          <span className='font-mono text-[11px] uppercase tracking-wider text-muted'>
            Valores numéricos
          </span>
          <span className='font-mono text-[10px] text-muted tabular-nums'>
            {parsed.values.length} valores detectados
          </span>
        </span>
        <textarea
          rows={5}
          value={valuesText}
          onChange={(event) => setValuesText(event.target.value)}
          className='interactive-control w-full resize-y rounded-xl border border-subtle bg-surface p-3.5 font-mono text-sm leading-relaxed text-primary placeholder:text-muted/60 focus:border-accent focus:outline-none tabular-nums'
          placeholder='142, 151, 168, 159, 176, 184'
        />
        <span className='flex items-start gap-1.5 text-[11px] text-muted'>
          <Info className='mt-0.5 h-3.5 w-3.5 shrink-0' strokeWidth={1.5} />
          Separa con comas, espacios o saltos de línea. Usa punto para decimales (ej. 12.5).
        </span>
      </label>

      <label className='block space-y-1.5'>
        <span className='flex flex-wrap items-center justify-between gap-2'>
          <span className='font-mono text-[11px] uppercase tracking-wider text-muted'>
            Etiquetas opcionales
          </span>
          <span className='font-mono text-[10px] text-muted'>automáticas si se dejan vacías</span>
        </span>
        <textarea
          rows={2}
          value={labelsText}
          onChange={(event) => setLabelsText(event.target.value)}
          className='interactive-control w-full resize-y rounded-xl border border-subtle bg-surface p-3 font-mono text-sm leading-relaxed text-primary placeholder:text-muted/60 focus:border-accent focus:outline-none'
          placeholder='Ene, Feb, Mar, Abr, May, Jun'
        />
      </label>

      <div className='flex flex-col gap-2 border-t border-subtle pt-4 sm:flex-row sm:items-center sm:justify-between'>
        <PeriodFilterBar
          selectedOrders={selectedOrders}
          onToggleOrder={toggleOrder}
          label='Promedios a calcular:'
        />
        <span className='font-mono text-[10px] text-muted'>
          PMS y PMC se calculan para cada orden seleccionado
        </span>
      </div>

      {parsed.invalidTokens.length > 0 && (
        <div
          role='alert'
          className='flex items-start gap-2 rounded-xl border border-subtle px-3.5 py-2.5 text-xs'
          style={{ backgroundColor: 'var(--status-danger-bg)', color: 'var(--status-danger-fg)' }}
        >
          <AlertTriangle className='mt-0.5 h-3.5 w-3.5 shrink-0' strokeWidth={1.5} />
          <span>No se pudieron interpretar: {parsed.invalidTokens.slice(0, 8).join(', ')}.</span>
        </div>
      )}

      {visibleErrors.length > 0 && (
        <ul
          role='alert'
          className='space-y-1 rounded-xl border border-subtle px-3.5 py-3 text-xs'
          style={{ backgroundColor: 'var(--status-mod-bg)', color: 'var(--status-mod-fg)' }}
        >
          {visibleErrors.map((error) => (
            <li key={error} className='flex items-start gap-1.5'>
              <AlertTriangle className='mt-0.5 h-3.5 w-3.5 shrink-0' strokeWidth={1.5} />
              <span>{error}</span>
            </li>
          ))}
        </ul>
      )}

      <div className='flex flex-wrap items-center justify-between gap-3'>
        <span className='inline-flex items-center gap-1.5 font-mono text-[10px] text-muted uppercase tracking-wider'>
          <PenLine className='h-3 w-3 text-accent' strokeWidth={1.5} />
          sin llamadas de red
        </span>
        <button
          type='button'
          onClick={handleSubmit}
          disabled={isCalculating}
          className='interactive-control inline-flex w-full items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold disabled:opacity-45 sm:w-auto'
          style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
        >
          <Calculator className='h-4 w-4' strokeWidth={1.5} />
          {isCalculating ? 'Calculando...' : 'Calcular offline (sin IA)'}
        </button>
      </div>
    </div>
  );
}
