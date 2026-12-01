import type { SiteId, TopPage } from '@dashboard/model/dashboard.model';
import { SITE_COLORS, dashboardDataService } from '@dashboard/service/dashboard-data.service';
import { formatService } from '@shared/service/format.service';

export function RankingTableCard({ pages, selected }: { pages: TopPage[]; selected: SiteId | null }) {
  const max = dashboardDataService.maxOf(pages.map((page) => page.views));

  return (
    <article className="card span-3">
      <h2 className="card-title">Ranking de páginas y artículos</h2>
      <p className="card-subtitle">{selected ? 'Filtrado por el sitio elegido (top 10 general)' : 'Las 10 páginas con más visitas'}</p>
      {pages.length ? (
        <div className="table-wrap">
          <table className="ranking">
            <thead>
              <tr>
                <th scope="col">#</th>
                <th scope="col">Página</th>
                <th scope="col">Visitas</th>
                <th scope="col">Únicos</th>
                <th scope="col">Permanencia</th>
              </tr>
            </thead>
            <tbody>
              {pages.map((page, index) => (
                <tr key={`${page.site}${page.path}`}>
                  <td>{index + 1}</td>
                  <td>
                    <span className="color-dot" style={{ background: SITE_COLORS[page.site] }} />
                    <span className="ranking-title">{page.title}</span>
                    <small className="ranking-path">{page.path}</small>
                  </td>
                  <td>
                    <div className="ranking-bar">
                      <span style={{ width: `${(page.views / max) * 100}%` }} />
                      <strong>{formatService.number(page.views)}</strong>
                    </div>
                  </td>
                  <td>{formatService.number(page.visitors)}</td>
                  <td>{formatService.duration(page.avgDwellSec)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="state-box">Sin páginas para mostrar.</div>
      )}
    </article>
  );
}
