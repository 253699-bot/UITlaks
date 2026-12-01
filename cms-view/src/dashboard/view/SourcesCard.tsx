import type { MetricsSummary } from '@dashboard/model/dashboard.model';
import { dashboardDataService } from '@dashboard/service/dashboard-data.service';
import { formatService } from '@shared/service/format.service';

export function SourcesCard({ referrers }: Pick<MetricsSummary, 'referrers'>) {
  const max = dashboardDataService.maxOf(referrers.map((item) => item.views));

  return (
    <article className="card">
      <h2 className="card-title">Origen de las visitas</h2>
      <p className="card-subtitle">Sitio de referencia o acceso directo</p>
      <ul className="hbars compact">
        {referrers.length ? (
          referrers.map((item) => (
            <li key={item.source}>
              <div className="hbar-head">
                <span>{item.source}</span>
                <strong>{formatService.number(item.views)}</strong>
              </div>
              <div className="hbar-track">
                <span style={{ width: `${(item.views / max) * 100}%` }} />
              </div>
            </li>
          ))
        ) : (
          <li className="muted">Sin datos todavía</li>
        )}
      </ul>
    </article>
  );
}
