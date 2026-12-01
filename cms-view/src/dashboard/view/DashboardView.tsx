import '@dashboard/view/dashboard.css';
import { useDashboardViewModel } from '@dashboard/viewmodel/useDashboardViewModel';
import { PERIOD_OPTIONS } from '@dashboard/service/dashboard-data.service';
import { SummaryQuadrants } from '@dashboard/view/SummaryQuadrants';
import { TrafficPieCard } from '@dashboard/view/TrafficPieCard';
import { TimelineCard } from '@dashboard/view/TimelineCard';
import { RetentionHistogramCard } from '@dashboard/view/RetentionHistogramCard';
import { RankingTableCard } from '@dashboard/view/RankingTableCard';
import { SourcesCard } from '@dashboard/view/SourcesCard';
import { DevicesCard } from '@dashboard/view/DevicesCard';
import type { Notify } from '@shared/model/shared.model';
import { formatService } from '@shared/service/format.service';
import { IconRefresh } from '@shared/view/SvgIcons';

interface DashboardViewProps {
  token: string;
  onNotify: Notify;
  onSessionExpired: () => void;
}

export function DashboardView({ token, onNotify, onSessionExpired }: DashboardViewProps) {
  const vm = useDashboardViewModel(token, onNotify, onSessionExpired);
  const summary = vm.summary;

  return (
    <section aria-labelledby="dashboard-title">
      <header className="page-header">
        <div>
          <h1 id="dashboard-title">Dashboard de métricas</h1>
          <p>
            Navegación real del blog, sus landings y la landing del CMS
            {summary ? ` · ${summary.periodLabel} · actualizado ${formatService.date(summary.generatedAt)}` : ''}
          </p>
        </div>
        <div className="dashboard-controls">
          <div className="segmented" role="group" aria-label="Periodo">
            {PERIOD_OPTIONS.map((option) => (
              <button
                key={option.key}
                type="button"
                className={vm.period === option.key ? 'active' : ''}
                aria-pressed={vm.period === option.key}
                onClick={() => vm.setPeriod(option.key)}
              >
                {option.label}
              </button>
            ))}
          </div>
          <button type="button" className="btn btn-icon" onClick={vm.refresh} aria-label="Actualizar">
            <IconRefresh />
          </button>
        </div>
      </header>

      {vm.error ? (
        <div className="card state-box error" role="alert">
          {vm.error}{' '}
          <button type="button" className="btn btn-sm" onClick={vm.refresh}>Reintentar</button>
        </div>
      ) : !summary ? (
        <div className="card state-box">Cargando métricas…</div>
      ) : (
        <div className={`dashboard-grid ${vm.loading ? 'is-loading' : ''}`}>
          <SummaryQuadrants totals={summary.totals} bots={summary.bots} />
          {summary.totals.views === 0 ? (
            <div className="card state-box dashboard-empty">
              Aún no hay visitas en este periodo. Abre el blog o la landing del CMS para generar las primeras.
            </div>
          ) : null}
          <TimelineCard points={summary.timeline} />
          <TrafficPieCard slices={vm.slices} sites={summary.sites} selected={vm.selectedSite} onSelect={vm.toggleSite} />
          <RetentionHistogramCard sites={summary.sites} />
          <SourcesCard referrers={summary.referrers} />
          <DevicesCard devices={summary.devices} bots={summary.bots} />
          <RankingTableCard pages={vm.topPages} selected={vm.selectedSite} />
        </div>
      )}
    </section>
  );
}
