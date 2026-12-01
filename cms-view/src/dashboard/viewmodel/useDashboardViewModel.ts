import { useCallback, useEffect, useMemo, useState } from 'react';
import type { MetricsSummary, PeriodKey, SiteId } from '@dashboard/model/dashboard.model';
import { dashboardDataService } from '@dashboard/service/dashboard-data.service';
import { HttpError } from '@shared/model/shared.model';
import type { Notify } from '@shared/model/shared.model';

export function useDashboardViewModel(token: string, onNotify: Notify, onSessionExpired: () => void) {
  const [period, setPeriod] = useState<PeriodKey>('1w');
  const [summary, setSummary] = useState<MetricsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedSite, setSelectedSite] = useState<SiteId | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    dashboardDataService
      .fetchSummary(token, period, controller.signal)
      .then((data) => setSummary(data))
      .catch((reason: Error) => {
        if (reason.name === 'AbortError') return;
        if (reason instanceof HttpError && (reason.status === 401 || reason.status === 403)) {
          onNotify('La sesión ya no es válida. Vuelve a entrar.', 'error');
          onSessionExpired();
          return;
        }
        setError(reason.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [token, period, reloadKey, onNotify, onSessionExpired]);

  const refresh = useCallback(() => setReloadKey((key) => key + 1), []);
  const toggleSite = useCallback((id: SiteId) => setSelectedSite((prev) => (prev === id ? null : id)), []);

  const slices = useMemo(() => (summary ? dashboardDataService.pieSlices(summary.sites) : []), [summary]);
  const topPages = useMemo(
    () => (summary ? summary.topPages.filter((page) => !selectedSite || page.site === selectedSite) : []),
    [summary, selectedSite],
  );

  return { period, setPeriod, summary, loading, error, refresh, selectedSite, toggleSite, slices, topPages };
}
