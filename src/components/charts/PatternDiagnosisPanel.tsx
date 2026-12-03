import { CalendarRange, Cpu, RefreshCw, Repeat, Shuffle } from 'lucide-react';
import {
  ComponentDiagnostic,
  PatternDiagnosis,
  PresenceLevel,
  SeriesStatistics,
} from '../../engine/types.ts';
import { SpotlightCard } from '../react-bits/SpotlightCard.tsx';

interface PatternDiagnosisPanelProps {
  diagnosis: PatternDiagnosis;
  statistics: SeriesStatistics;
  isClassifying: boolean;
  onRefreshAiDiagnosis: () => void;
}

function presenceStyle(presence: PresenceLevel): { bg: string; fg: string } {
  switch (presence) {
    case 'Alto':
      return { bg: 'var(--status-high-bg)', fg: 'var(--status-high-fg)' };
    case 'Moderado':
      return { bg: 'var(--status-mod-bg)', fg: 'var(--status-mod-fg)' };
    case 'Bajo':
      return { bg: 'var(--status-low-bg)', fg: 'var(--status-low-fg)' };
    case 'No evidente':
    default:
      return { bg: 'var(--bg-subtle)', fg: 'var(--text-muted)' };
  }
}

const COMPONENT_META: Record<
  ComponentDiagnostic['component'],
  {
    title: string;
    subtitle: string;
    icon: typeof CalendarRange;
  }
> = {
  estacional: {
    title: 'Componente Estacional',
    subtitle: 'Patrones repetitivos en intervalos fijos dentro del ciclo',
    icon: CalendarRange,
  },
  ciclico: {
    title: 'Componente Cíclico',
    subtitle: 'Ondas suaves de duración variable (> 1 año o multiescala)',
    icon: Repeat,
  },
  aleatorio: {
    title: 'Componente Aleatorio',
    subtitle: 'Fluctuaciones irregulares o ruido residual impredecible',
    icon: Shuffle,
  },
};

export function PatternDiagnosisPanel({
  diagnosis,
  statistics,
  isClassifying,
  onRefreshAiDiagnosis,
}: PatternDiagnosisPanelProps) {
  const cards: ComponentDiagnostic[] = [
    diagnosis.estacional,
    diagnosis.ciclico,
    diagnosis.aleatorio,
  ];

  return (
    <section aria-label="Clasificación de componentes" className="space-y-4">
      <SpotlightCard className="p-5 sm:p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider text-muted">
              Comportamiento predominante:
            </span>
            <span
              className="rounded-full px-3 py-1 font-mono text-xs font-semibold uppercase"
              style={{
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent)',
              }}
            >
              {diagnosis.predominant}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-subtle bg-surface px-2.5 py-0.5 font-mono text-[10px] text-muted">
              <Cpu className="h-3 w-3 text-accent" strokeWidth={1.5} />
              {diagnosis.source === 'ai'
                ? `IA · ${diagnosis.providerLabel ?? 'modelo'}`
                : 'Motor estadístico local'}
            </span>
            {isClassifying && (
              <span
                role="status"
                aria-live="polite"
                className="inline-flex items-center gap-1.5 rounded-full border border-subtle bg-surface px-2.5 py-0.5 font-mono text-[10px] text-muted"
              >
                <span className="skeleton-shimmer h-1 w-5 rounded-full" />
                IA en curso
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onRefreshAiDiagnosis}
            disabled={isClassifying}
            className="interactive-control inline-flex items-center gap-1.5 rounded-xl border border-subtle bg-surface px-3 py-1.5 text-xs font-medium text-primary hover:border-strong disabled:opacity-50"
          >
            <RefreshCw className="h-3.5 w-3.5 text-accent" strokeWidth={1.5} />
            {isClassifying
              ? 'Analizando con IA…'
              : diagnosis.source === 'ai'
                ? 'Reanalizar con IA'
                : 'Interpretar con IA'}
          </button>
        </div>

        <p className="text-sm leading-relaxed text-primary/95">{diagnosis.executiveSummary}</p>
      </SpotlightCard>

      {/* 3 Diagnostic Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        {cards.map((card) => {
          const meta = COMPONENT_META[card.component];
          const Icon = meta.icon;
          const badge = presenceStyle(card.presence);
          const pct = Math.round(Math.min(1, Math.max(0, card.score)) * 100);

          return (
            <article
              key={card.component}
              className="hard-edge-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-subtle bg-surface">
                      <Icon className="h-4 w-4 text-accent" strokeWidth={1.5} />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-primary">{meta.title}</h3>
                      <p className="text-[11px] text-muted leading-snug">{meta.subtitle}</p>
                    </div>
                  </div>
                </div>

                {/* Presence badge & quantitative score bar */}
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold"
                    style={{ backgroundColor: badge.bg, color: badge.fg }}
                  >
                    {card.presence}
                  </span>
                  <span className="font-mono text-[11px] text-muted tabular-nums">
                    Índice: {pct}%
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-surface overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300 ease-out"
                    style={{
                      width: `${Math.max(6, pct)}%`,
                      backgroundColor: badge.fg,
                    }}
                  />
                </div>

                <p className="text-xs leading-relaxed text-primary/90">{card.justification}</p>
              </div>

              <div className="border-t border-subtle pt-3 space-y-1.5">
                <span className="block font-mono text-[10px] uppercase tracking-wider text-muted">
                  Tramos / puntos en la gráfica
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {card.observedSegments.map((seg, idx) => (
                    <span
                      key={idx}
                      className="rounded-lg border border-subtle bg-surface px-2 py-1 font-mono text-[11px] text-primary"
                    >
                      {seg}
                    </span>
                  ))}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Supporting Statistical Evidence Strip */}
      <div className="hard-edge-card rounded-2xl p-4 sm:p-5 space-y-3">
        <span className="block font-mono text-[11px] uppercase tracking-wider text-muted">
          Métricas estadísticas calculadas en la app (respaldo del diagnóstico)
        </span>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 font-mono text-xs tabular-nums">
          <div className="rounded-xl border border-subtle bg-surface p-3">
            <span className="block text-[10px] text-muted">Tendencia R²</span>
            <span className="font-semibold text-primary">
              {statistics.trend.rSquared.toFixed(2)}
            </span>
          </div>
          <div className="rounded-xl border border-subtle bg-surface p-3">
            <span className="block text-[10px] text-muted">Fuerza estac.</span>
            <span className="font-semibold text-primary">
              {(statistics.periodicity.seasonalStrength * 100).toFixed(0)}%
            </span>
          </div>
          <div className="rounded-xl border border-subtle bg-surface p-3">
            <span className="block text-[10px] text-muted">Fuerza cíclica</span>
            <span className="font-semibold text-primary">
              {(statistics.cyclicality.cyclicalStrength * 100).toFixed(0)}%
            </span>
          </div>
          <div className="rounded-xl border border-subtle bg-surface p-3">
            <span className="block text-[10px] text-muted">ACF Lag-1 (s/t)</span>
            <span className="font-semibold text-primary">
              {statistics.autocorrelation.lag1Detrended.toFixed(2)}
            </span>
          </div>
          <div className="rounded-xl border border-subtle bg-surface p-3">
            <span className="block text-[10px] text-muted">Varianza resid.</span>
            <span className="font-semibold text-primary">
              {(statistics.irregularity.residualVarianceRatio * 100).toFixed(0)}%
            </span>
          </div>
          <div className="rounded-xl border border-subtle bg-surface p-3">
            <span className="block text-[10px] text-muted">Pico espectral</span>
            <span className="font-semibold text-primary">
              {statistics.periodicity.periodogramPeakPeriod !== null
                ? `T=${statistics.periodicity.periodogramPeakPeriod}`
                : 'N/D'}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
