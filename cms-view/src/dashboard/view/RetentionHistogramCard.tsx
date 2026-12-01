import type { SiteStats } from '@dashboard/model/dashboard.model';
import { SITE_COLORS, dashboardDataService } from '@dashboard/service/dashboard-data.service';
import { formatService } from '@shared/service/format.service';

export function RetentionHistogramCard({ sites }: { sites: SiteStats[] }) {
  const max = dashboardDataService.maxOf(sites.map((site) => site.avgDwellSec));

  return (
    <article className="card">
      <h2 className="card-title">Retención por sitio</h2>
      <p className="card-subtitle">Permanencia media y rebote</p>
      <ul className="hbars">
        {sites.map((site) => (
          <li key={site.id}>
            <div className="hbar-head">
              <span>{site.name}</span>
              <strong>{formatService.duration(site.avgDwellSec)}</strong>
            </div>
            <div className="hbar-track">
              <span style={{ width: `${(site.avgDwellSec / max) * 100}%`, background: SITE_COLORS[site.id] }} />
            </div>
            <small>Rebote {formatService.percent(site.bounceRate)} · {formatService.number(site.visitors)} únicos</small>
          </li>
        ))}
      </ul>
    </article>
  );
}
