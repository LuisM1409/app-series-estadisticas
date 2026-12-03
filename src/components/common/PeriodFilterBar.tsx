import { MOVING_AVERAGE_ORDERS, MovingAverageOrder } from '../../engine/types.ts';

export const ORDER_COLORS: Record<MovingAverageOrder, string> = {
  3: 'var(--series-ma3)',
  4: 'var(--series-ma4)',
  5: 'var(--series-ma5)',
  6: 'var(--series-ma6)',
};

interface PeriodFilterBarProps {
  selectedOrders: MovingAverageOrder[];
  onToggleOrder: (order: MovingAverageOrder) => void;
  label?: string;
}

export function PeriodFilterBar({
  selectedOrders,
  onToggleOrder,
  label = 'Periodos activos:',
}: PeriodFilterBarProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="font-mono text-[11px] uppercase tracking-wider text-muted mr-1">
        {label}
      </span>
      {MOVING_AVERAGE_ORDERS.map((order) => {
        const active = selectedOrders.includes(order);
        return (
          <button
            key={order}
            type="button"
            aria-pressed={active}
            onClick={() => onToggleOrder(order)}
            className={`interactive-control inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 font-mono text-xs font-medium tabular-nums ${
              active
                ? 'border-strong bg-subtle text-primary'
                : 'border-subtle bg-elevated text-muted opacity-70 hover:opacity-100'
            }`}
          >
            <span
              aria-hidden="true"
              className="h-2 w-2 rounded-full"
              style={{
                backgroundColor: active ? ORDER_COLORS[order] : 'var(--text-muted)',
              }}
            />
            <span>k = {order}</span>
          </button>
        );
      })}
    </div>
  );
}
