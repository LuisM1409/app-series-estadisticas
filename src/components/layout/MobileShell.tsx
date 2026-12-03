import React from 'react';
import {
  Activity,
  BarChart3,
  Cpu,
  LucideIcon,
  Moon,
  Sparkles,
  Sun,
  Table2,
} from 'lucide-react';
import { HealthResponse } from '../../services/api.ts';

export type ActiveTab = 'resumen' | 'tablas' | 'graficas';

interface MobileShellProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  health: HealthResponse | null;
  datasetSummary?: { title: string; count: number; unit: string } | null;
  hasPendingChanges?: boolean;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{ id: ActiveTab; label: string; icon: LucideIcon }> = [
  { id: 'resumen', label: 'Resumen / IA', icon: Sparkles },
  { id: 'tablas', label: 'Tablas', icon: Table2 },
  { id: 'graficas', label: 'Gráficas', icon: BarChart3 },
];

export function MobileShell({
  activeTab,
  onTabChange,
  theme,
  onToggleTheme,
  health,
  datasetSummary,
  hasPendingChanges = false,
  children,
}: MobileShellProps) {
  const healthBadge = health
    ? !health.ok
      ? { label: 'API offline', bg: 'var(--status-danger-bg)', fg: 'var(--status-danger-fg)' }
      : health.aiConfigured
        ? {
            label: `IA · ${health.provider}`,
            bg: 'var(--status-high-bg)',
            fg: 'var(--status-high-fg)',
          }
        : { label: 'Sin API key', bg: 'var(--status-mod-bg)', fg: 'var(--status-mod-fg)' }
    : null;

  return (
    <div className="min-h-[100dvh] flex flex-col bg-surface text-primary">
      {/* Sticky Top Header */}
      <header
        className="sticky top-0 z-40 border-b border-subtle backdrop-blur-md"
        style={{ backgroundColor: 'color-mix(in srgb, var(--bg-surface) 88%, transparent)' }}
      >
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-strong"
              style={{ backgroundColor: 'var(--accent-soft)' }}
            >
              <Activity className="h-4 w-4 text-accent" strokeWidth={1.5} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold tracking-tight text-primary sm:text-base">
                  Chronos IA
                </span>
                {healthBadge && (
                  <span
                    className="inline-flex items-center gap-1 rounded-full border border-subtle px-2 py-0.5 font-mono text-[10px] font-medium tabular-nums"
                    style={{
                      backgroundColor: healthBadge.bg,
                      color: healthBadge.fg,
                    }}
                  >
                    <Cpu className="h-2.5 w-2.5" strokeWidth={1.5} />
                    {healthBadge.label}
                  </span>
                )}
              </div>
              <p className="truncate text-[11px] text-muted font-mono tabular-nums">
                {datasetSummary
                  ? `${datasetSummary.count} pts · ${datasetSummary.unit}`
                  : 'Series temporales & pronósticos'}
              </p>
            </div>
          </div>

          {/* Desktop / Tablet Tab Switcher */}
          <nav
            aria-label="Secciones principales"
            className="hidden md:flex items-center gap-1 rounded-xl border border-subtle bg-elevated p-1"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onTabChange(item.id)}
                  className={`interactive-control relative flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
                    isActive
                      ? 'bg-subtle text-primary border border-strong'
                      : 'text-muted hover:text-primary border border-transparent'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>{item.label}</span>
                  {item.id === 'resumen' && hasPendingChanges && (
                    <span
                      title="Cambios pendientes de calcular"
                      className="h-1.5 w-1.5 rounded-full bg-amber-400"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Theme Toggle */}
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
            className="interactive-control flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-subtle bg-elevated text-muted hover:border-strong hover:text-primary"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4" strokeWidth={1.5} />
            ) : (
              <Moon className="h-4 w-4" strokeWidth={1.5} />
            )}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-4 pb-28 sm:px-6 md:pb-12">
        {children}
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Navegación móvil"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-subtle backdrop-blur-md md:hidden"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--bg-elevated) 92%, transparent)',
          paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))',
        }}
      >
        <div className="mx-auto grid max-w-md grid-cols-3 gap-1 px-3 pt-2">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`interactive-control relative flex flex-col items-center justify-center gap-1 rounded-xl py-2 text-[11px] font-medium ${
                  isActive
                    ? 'text-accent bg-subtle border border-subtle'
                    : 'text-muted hover:text-primary border border-transparent'
                }`}
              >
                <Icon className="h-4 w-4" strokeWidth={1.5} />
                <span>{item.label}</span>
                {item.id === 'resumen' && hasPendingChanges && (
                  <span className="absolute top-1.5 right-5 h-1.5 w-1.5 rounded-full bg-amber-400" />
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
