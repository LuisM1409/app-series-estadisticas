import { ArrowRight, BarChart2, Sparkles } from 'lucide-react';

interface EmptyStateProps {
  title: string;
  description: string;
  onGoToSummary: () => void;
  onLoadDefaultExample?: () => void;
}

export function EmptyState({
  title,
  description,
  onGoToSummary,
  onLoadDefaultExample,
}: EmptyStateProps) {
  return (
    <div className="hard-edge-card rounded-2xl p-6 sm:p-8 flex flex-col items-start gap-4">
      <div
        className="flex h-11 w-11 items-center justify-center rounded-xl border border-strong"
        style={{ backgroundColor: 'var(--accent-soft)' }}
      >
        <BarChart2 className="h-5 w-5 text-accent" strokeWidth={1.5} />
      </div>
      <div className="space-y-1.5 max-w-lg">
        <h2 className="text-lg font-semibold text-primary">{title}</h2>
        <p className="text-sm leading-relaxed text-muted">{description}</p>
      </div>
      <div className="flex flex-wrap items-center gap-3 pt-1">
        <button
          type="button"
          onClick={onGoToSummary}
          className="interactive-control inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold"
          style={{
            backgroundColor: 'var(--accent)',
            color: 'var(--accent-contrast)',
          }}
        >
          <Sparkles className="h-4 w-4" strokeWidth={1.5} />
          Ir a entrada de datos
        </button>
        {onLoadDefaultExample && (
          <button
            type="button"
            onClick={onLoadDefaultExample}
            className="interactive-control inline-flex items-center gap-2 rounded-xl border border-subtle bg-subtle px-4 py-2.5 text-sm font-medium text-primary hover:border-strong"
          >
            <span>Cargar ejemplo Monitores Gamer</span>
            <ArrowRight className="h-4 w-4 text-muted" strokeWidth={1.5} />
          </button>
        )}
      </div>
    </div>
  );
}
