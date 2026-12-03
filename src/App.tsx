import { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { ChartsView } from './components/charts/ChartsView.tsx';
import { EmptyState } from './components/common/EmptyState.tsx';
import { ActiveTab, MobileShell } from './components/layout/MobileShell.tsx';
import { InputMode, SummaryView } from './components/summary/SummaryView.tsx';
import { MovingAverageTables } from './components/tables/MovingAverageTables.tsx';
import { computeAllMovingAverages } from './engine/movingAverages.ts';
import { EXAMPLE_PRESETS } from './engine/presets.ts';
import { analyzeSeriesStatistics } from './engine/statistics.ts';
import {
  ExamplePreset,
  MovingAverageOrder,
  MovingAverageResult,
  PatternDiagnosis,
  SeriesStatistics,
  TimeSeriesDataset,
} from './engine/types.ts';
import {
  ApiRequestError,
  HealthResponse,
  classifySeriesWithAi,
  fetchApiHealth,
  parsePromptWithAi,
} from './services/api.ts';

gsap.registerPlugin(ScrollTrigger);

function cloneDataset(ds: TimeSeriesDataset): TimeSeriesDataset {
  return {
    title: ds.title,
    unit: ds.unit,
    periodType: ds.periodType,
    warnings: ds.warnings ? [...ds.warnings] : [],
    points: ds.points.map((p) => ({ ...p })),
  };
}

function serializeDataset(ds: TimeSeriesDataset | null): string {
  if (!ds) return '';
  return JSON.stringify({
    title: ds.title.trim(),
    unit: ds.unit.trim(),
    periodType: ds.periodType,
    points: ds.points.map((p) => ({ label: p.label.trim(), value: p.value })),
  });
}

function buildManualStatement(dataset: TimeSeriesDataset): string {
  const values = dataset.points.map((point) => `${point.label}: ${point.value}`).join(', ');
  return `Serie ingresada manualmente: ${dataset.title}. ${dataset.points.length} periodos de tipo ${dataset.periodType}, expresados en ${dataset.unit}. Datos registrados: ${values}.`;
}

export function App() {
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = localStorage.getItem('chronos-theme');
    return saved === 'light' ? 'light' : 'dark';
  });

  const [activeTab, setActiveTab] = useState<ActiveTab>('resumen');
  const [health, setHealth] = useState<HealthResponse | null>(null);

  const [promptText, setPromptText] = useState<string>(EXAMPLE_PRESETS[0].prompt);
  const [inputMode, setInputMode] = useState<InputMode>('ai');
  const [originalDataset, setOriginalDataset] = useState<TimeSeriesDataset | null>(null);
  const [draftDataset, setDraftDataset] = useState<TimeSeriesDataset | null>(null);
  const [draftSourceLabel, setDraftSourceLabel] = useState<string>('Ejemplo');

  const [calculatedDataset, setCalculatedDataset] = useState<TimeSeriesDataset | null>(null);
  const [maResult, setMaResult] = useState<MovingAverageResult | null>(null);
  const [statistics, setStatistics] = useState<SeriesStatistics | null>(null);
  const [diagnosis, setDiagnosis] = useState<PatternDiagnosis | null>(null);

  const [selectedOrders, setSelectedOrders] = useState<MovingAverageOrder[]>([3, 4, 5, 6]);
  const [showDeviations, setShowDeviations] = useState<boolean>(true);
  const [calculatedStatement, setCalculatedStatement] = useState<string>('');

  const [isParsing, setIsParsing] = useState<boolean>(false);
  const [isClassifying, setIsClassifying] = useState<boolean>(false);
  const [parseError, setParseError] = useState<ApiRequestError | Error | null>(null);
  const [classifyError, setClassifyError] = useState<ApiRequestError | Error | null>(null);

  const lenisRef = useRef<Lenis | null>(null);
  const tabContentRef = useRef<HTMLDivElement>(null);

  // Sync theme to <html>
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('chronos-theme', theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#0A0A0C' : '#F4F4F1');
    }
  }, [theme]);

  // Lenis + GSAP ticker setup with full cleanup
  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const lenis = new Lenis({
      duration: 0.95,
      smoothWheel: true,
    });
    lenisRef.current = lenis;

    lenis.on('scroll', ScrollTrigger.update);

    const updateLenis = (time: number) => {
      lenis.raf(time * 1000);
    };

    gsap.ticker.add(updateLenis);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(updateLenis);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  // GSAP subtle entrance on tab change
  useEffect(() => {
    const el = tabContentRef.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        el,
        { opacity: 0, y: 8 },
        {
          opacity: 1,
          y: 0,
          duration: 0.24,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
        },
      );
    }, el);

    return () => ctx.revert();
  }, [activeTab]);

  // Check API health once on startup
  useEffect(() => {
    let active = true;
    fetchApiHealth()
      .then((res) => {
        if (active) setHealth(res);
      })
      .catch(() => {
        if (active) {
          setHealth({ ok: false, aiConfigured: false, provider: 'none', model: 'offline' });
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const isDraftDirty = useMemo(() => {
    if (!draftDataset) return false;
    if (!calculatedDataset) return true;
    return serializeDataset(draftDataset) !== serializeDataset(calculatedDataset);
  }, [draftDataset, calculatedDataset]);

  const canResetDraft = useMemo(() => {
    if (!draftDataset || !originalDataset) return false;
    return serializeDataset(draftDataset) !== serializeDataset(originalDataset);
  }, [draftDataset, originalDataset]);

  const handleToggleOrder = (order: MovingAverageOrder) => {
    setSelectedOrders((prev) =>
      prev.includes(order) ? prev.filter((o) => o !== order) : [...prev, order],
    );
  };

  const handleTabChange = (tab: ActiveTab) => {
    setActiveTab(tab);
    if (lenisRef.current) {
      lenisRef.current.scrollTo(0, { immediate: false });
    } else {
      window.scrollTo({ top: 0 });
    }
  };

  const runAnalysisForDataset = async (
    target: TimeSeriesDataset,
    options: { queryAiDiagnosis: boolean; statement?: string },
  ) => {
    const cleaned: TimeSeriesDataset = {
      title: target.title.trim(),
      unit: target.unit.trim() || 'unidades',
      periodType: target.periodType,
      warnings: target.warnings ?? [],
      points: target.points.map((p) => ({
        id: p.id,
        label: p.label.trim(),
        value: Number(p.value),
      })),
    };

    const nextMa = computeAllMovingAverages(cleaned.points);
    const nextStats = analyzeSeriesStatistics(cleaned, nextMa);

    setCalculatedDataset(cleaned);
    setMaResult(nextMa);
    setStatistics(nextStats);
    setDiagnosis(nextStats.heuristicDiagnosis);
    setCalculatedStatement(options.statement ?? promptText);
    setClassifyError(null);

    const shouldCallAi = options.queryAiDiagnosis;
    if (!shouldCallAi) return;

    setIsClassifying(true);
    try {
      const aiDiagnosis = await classifySeriesWithAi(cleaned, nextStats);
      setDiagnosis(aiDiagnosis);
    } catch (err) {
      const errorObj = err instanceof Error ? err : new Error('No se pudo obtener la interpretación de IA.');
      setClassifyError(errorObj);
    } finally {
      setIsClassifying(false);
    }
  };

  const handleExtractWithAi = async () => {
    setParseError(null);
    setIsParsing(true);
    try {
      const result = await parsePromptWithAi(promptText);
      const cloned = cloneDataset(result.dataset);
      setOriginalDataset(cloneDataset(cloned));
      setDraftDataset(cloned);
      setDraftSourceLabel(`IA · ${result.providerLabel}`);
    } catch (err) {
      setParseError(err instanceof Error ? err : new Error('Error al procesar el enunciado.'));
    } finally {
      setIsParsing(false);
    }
  };

  const handleLoadPresetDirect = (preset: ExamplePreset) => {
    setParseError(null);
    setPromptText(preset.prompt);
    const cloned = cloneDataset(preset.dataset);
    setOriginalDataset(cloneDataset(cloned));
    setDraftDataset(cloned);
    setDraftSourceLabel(`Ejemplo · ${preset.shortLabel}`);
  };

  const handleLoadDefaultAndCalculate = async () => {
    const preset = EXAMPLE_PRESETS[0];
    setPromptText(preset.prompt);
    const cloned = cloneDataset(preset.dataset);
    setOriginalDataset(cloneDataset(cloned));
    setDraftDataset(cloned);
    setDraftSourceLabel(`Ejemplo · ${preset.shortLabel}`);
    await runAnalysisForDataset(cloned, {
      queryAiDiagnosis: inputMode === 'ai' && Boolean(health?.aiConfigured),
      statement: preset.prompt,
    });
  };

  const handleStartManualEntry = () => {
    setParseError(null);
    setInputMode('manual');
    setActiveTab('resumen');
  };

  const handleInputModeChange = (mode: InputMode) => {
    setInputMode(mode);
    if (mode === 'manual') {
      setParseError(null);
      setActiveTab('resumen');
    }
  };

  const handleManualSubmit = async (
    dataset: TimeSeriesDataset,
    orders: MovingAverageOrder[],
  ) => {
    const cloned = cloneDataset(dataset);
    setParseError(null);
    setClassifyError(null);
    setOriginalDataset(cloneDataset(cloned));
    setDraftDataset(cloned);
    setDraftSourceLabel('Manual offline');
    setSelectedOrders(orders);
    await runAnalysisForDataset(cloned, {
      queryAiDiagnosis: false,
      statement: buildManualStatement(cloned),
    });
  };

  return (
    <MobileShell
      activeTab={activeTab}
      onTabChange={handleTabChange}
      theme={theme}
      onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
      health={health}
      datasetSummary={
        calculatedDataset
          ? {
              title: calculatedDataset.title,
              count: calculatedDataset.points.length,
              unit: calculatedDataset.unit,
            }
          : null
      }
      hasPendingChanges={isDraftDirty}
    >
      <div ref={tabContentRef}>
        {activeTab === 'resumen' && (
          <SummaryView
            inputMode={inputMode}
            onInputModeChange={handleInputModeChange}
            promptText={promptText}
            onPromptChange={setPromptText}
            onExtractWithAi={handleExtractWithAi}
            onRetryExtract={() => {
              void handleExtractWithAi();
            }}
            onLoadPresetDirect={handleLoadPresetDirect}
            onStartManualEntry={handleStartManualEntry}
            selectedOrders={selectedOrders}
            onManualSubmit={handleManualSubmit}
            isParsing={isParsing}
            isClassifying={isClassifying}
            error={parseError}
            onDismissError={() => setParseError(null)}
            draftDataset={draftDataset}
            onDraftChange={setDraftDataset}
            onCalculate={() => {
              if (draftDataset) {
                void runAnalysisForDataset(draftDataset, {
                  queryAiDiagnosis: inputMode === 'ai' && Boolean(health?.aiConfigured),
                  statement: promptText,
                });
              }
            }}
            onResetDraft={() => {
              if (originalDataset) {
                setDraftDataset(cloneDataset(originalDataset));
              }
            }}
            canResetDraft={canResetDraft}
            isDraftDirty={isDraftDirty}
            draftSourceLabel={draftSourceLabel}
            calculatedDataset={calculatedDataset}
            maResult={maResult}
            statistics={statistics}
            diagnosis={diagnosis}
            onNavigate={handleTabChange}
          />
        )}

        {activeTab === 'tablas' &&
          (calculatedDataset && maResult ? (
            <MovingAverageTables
              dataset={calculatedDataset}
              maResult={maResult}
              selectedOrders={selectedOrders}
              onToggleOrder={handleToggleOrder}
              showDeviations={showDeviations}
              onToggleShowDeviations={setShowDeviations}
            />
          ) : (
            <EmptyState
              title="Aún no hay tablas calculadas"
              description="Extrae una serie con IA, usa Manual offline o carga un ejemplo. Pulsa Calcular para ver los promedios móviles simples y centrados (k = 3, 4, 5 y 6); el cálculo local no requiere internet."
              onGoToSummary={() => handleTabChange('resumen')}
              onLoadDefaultExample={() => {
                void handleLoadDefaultAndCalculate();
              }}
            />
          ))}

        {activeTab === 'graficas' &&
          (calculatedDataset && maResult && statistics && diagnosis ? (
            <ChartsView
              dataset={calculatedDataset}
              maResult={maResult}
              statistics={statistics}
              diagnosis={diagnosis}
              selectedOrders={selectedOrders}
              onToggleOrder={handleToggleOrder}
              isClassifying={isClassifying}
              classifyError={classifyError}
              onDismissClassifyError={() => setClassifyError(null)}
              onRefreshAiDiagnosis={() => {
                void runAnalysisForDataset(calculatedDataset, {
                  queryAiDiagnosis: true,
                  statement: calculatedStatement || promptText,
                });
              }}
              statementText={calculatedStatement || promptText}
              includeDeviations={showDeviations}
            />
          ) : (
            <EmptyState
              title="Sin gráficas ni diagnóstico todavía"
              description="Calcula una serie con IA o en Manual offline para visualizar las líneas comparativas, la desviación residual y el diagnóstico local estacional, cíclico y aleatorio."
              onGoToSummary={() => handleTabChange('resumen')}
              onLoadDefaultExample={() => {
                void handleLoadDefaultAndCalculate();
              }}
            />
          ))}
      </div>
    </MobileShell>
  );
}

export default App;
