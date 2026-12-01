export type PeriodKey = '1d' | '1w' | '1m' | '3m';

export type SiteId = 'blog' | 'landing-profesional' | 'landing-producto' | 'landing-cms';

export interface MetricTotals {
  views: number;
  visitors: number;
  sessions: number;
  avgDwellSec: number;
  bounceRate: number;
  deltaViews: number;
  deltaVisitors: number;
  deltaDwell: number;
  deltaBounce: number;
}

export interface SiteStats {
  id: SiteId;
  name: string;
  views: number;
  visitors: number;
  sessions: number;
  avgDwellSec: number;
  bounceRate: number;
  share: number;
  deltaViews: number;
}

export interface TopPage {
  site: SiteId;
  path: string;
  title: string;
  views: number;
  visitors: number;
  avgDwellSec: number;
}

export interface TimelinePoint {
  label: string;
  views: number;
  visitors: number;
}

export interface MetricsSummary {
  period: PeriodKey;
  periodLabel: string;
  generatedAt: string;
  totals: MetricTotals;
  bots: number;
  sites: SiteStats[];
  topPages: TopPage[];
  timeline: TimelinePoint[];
  referrers: { source: string; views: number }[];
  devices: Record<'desktop' | 'mobile' | 'tablet', number>;
}

export interface PeriodOption {
  key: PeriodKey;
  label: string;
}

export interface PieSlice {
  id: SiteId;
  name: string;
  color: string;
  views: number;
  pct: number;
  /** Longitud del arco y desplazamiento sobre la circunferencia (stroke-dasharray). */
  dash: number;
  offset: number;
}
