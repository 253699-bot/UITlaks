import type { MetricsSummary, PeriodKey, PeriodOption, PieSlice, SiteId, SiteStats } from '@dashboard/model/dashboard.model';
import { strapiClient } from '@shared/service/strapi-client.service';

export const PERIOD_OPTIONS: PeriodOption[] = [
  { key: '1d', label: '24 h' },
  { key: '1w', label: '7 días' },
  { key: '1m', label: '30 días' },
  { key: '3m', label: '90 días' },
];

export const SITE_COLORS: Record<SiteId, string> = {
  blog: '#2563eb',
  'landing-profesional': '#d97706',
  'landing-producto': '#059669',
  'landing-cms': '#9333ea',
};

export const PIE_RADIUS = 58;
export const PIE_CIRCUMFERENCE = 2 * Math.PI * PIE_RADIUS;

export const dashboardDataService = {
  async fetchSummary(token: string, period: PeriodKey, signal?: AbortSignal): Promise<MetricsSummary> {
    return strapiClient.request<MetricsSummary>('/metrics/summary', { token, query: { period }, signal });
  },

  /** Dona de tráfico por sitio: cada sitio es un arco de un círculo con stroke-dasharray. */
  pieSlices(sites: SiteStats[]): PieSlice[] {
    const total = sites.reduce((sum, site) => sum + site.views, 0);
    if (!total) return [];
    let accumulated = 0;
    return sites
      .filter((site) => site.views > 0)
      .map((site) => {
        const fraction = site.views / total;
        const slice = {
          id: site.id,
          name: site.name,
          color: SITE_COLORS[site.id],
          views: site.views,
          pct: fraction * 100,
          dash: fraction * PIE_CIRCUMFERENCE,
          offset: -accumulated * PIE_CIRCUMFERENCE,
        };
        accumulated += fraction;
        return slice;
      });
  },

  maxOf(values: number[]): number {
    return Math.max(1, ...values);
  },
};
