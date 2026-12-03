import type { MovingAverageOrder } from '../engine/types.ts';

export interface ReportPalette {
  background: string;
  surface: string;
  elevated: string;
  text: string;
  muted: string;
  border: string;
  accent: string;
  positive: string;
  negative: string;
  raw: string;
  trend: string;
  series: Record<MovingAverageOrder, string>;
}

const DARK_FALLBACK: ReportPalette = {
  background: '#0A0A0C',
  surface: '#121216',
  elevated: '#191920',
  text: '#F4F4F7',
  muted: '#9393A1',
  border: '#2A2A31',
  accent: '#10B981',
  positive: '#34D399',
  negative: '#FB7185',
  raw: '#F4F4F7',
  trend: '#FB7185',
  series: {
    3: '#10B981',
    4: '#F59E0B',
    5: '#22D3EE',
    6: '#A78BFA',
  },
};

function normalizeHex(value: string, fallback: string): string {
  const input = value.trim();
  if (!input) return fallback;

  if (/^#[0-9a-f]{3}$/i.test(input)) {
    return `#${input[1]}${input[1]}${input[2]}${input[2]}${input[3]}${input[3]}`.toUpperCase();
  }
  if (/^#[0-9a-f]{6}$/i.test(input)) return input.toUpperCase();

  const rgb = input.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i);
  if (rgb) {
    return `#${[rgb[1], rgb[2], rgb[3]]
      .map((component) => Math.max(0, Math.min(255, Math.round(Number(component)))))
      .map((component) => component.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()}`;
  }

  return fallback;
}

export function resolveReportPalette(): ReportPalette {
  if (typeof document === 'undefined') return DARK_FALLBACK;

  const styles = getComputedStyle(document.documentElement);
  const isLight = document.documentElement.getAttribute('data-theme') === 'light';
  const read = (variable: string, fallback: string) =>
    normalizeHex(styles.getPropertyValue(variable), fallback);

  return {
    background: read('--bg-surface', DARK_FALLBACK.background),
    surface: read('--bg-elevated', DARK_FALLBACK.surface),
    elevated: read('--bg-subtle', DARK_FALLBACK.elevated),
    text: read('--text-primary', DARK_FALLBACK.text),
    muted: read('--text-muted', DARK_FALLBACK.muted),
    border: isLight ? '#D4D4D1' : '#2A2A31',
    accent: read('--accent', DARK_FALLBACK.accent),
    positive: read('--status-high-fg', DARK_FALLBACK.positive),
    negative: read('--status-danger-fg', DARK_FALLBACK.negative),
    raw: read('--series-raw', DARK_FALLBACK.raw),
    trend: read('--series-trend', DARK_FALLBACK.trend),
    series: {
      3: read('--series-ma3', DARK_FALLBACK.series[3]),
      4: read('--series-ma4', DARK_FALLBACK.series[4]),
      5: read('--series-ma5', DARK_FALLBACK.series[5]),
      6: read('--series-ma6', DARK_FALLBACK.series[6]),
    },
  };
}

export function docxColor(color: string): string {
  return normalizeHex(color, '#000000').replace('#', '');
}

export function mixWithWhite(color: string, whiteRatio: number): string {
  const normalized = normalizeHex(color, '#000000').slice(1);
  const ratio = Math.max(0, Math.min(1, whiteRatio));
  const channels = [0, 2, 4].map((offset) => Number.parseInt(normalized.slice(offset, offset + 2), 16));
  const mixed = channels.map((channel) => Math.round(channel + (255 - channel) * ratio));
  return `#${mixed.map((channel) => channel.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}
