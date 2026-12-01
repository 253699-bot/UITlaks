import type { PieSlice, SiteId, SiteStats } from '@dashboard/model/dashboard.model';
import { PIE_CIRCUMFERENCE, PIE_RADIUS, SITE_COLORS } from '@dashboard/service/dashboard-data.service';
import { formatService } from '@shared/service/format.service';

interface TrafficPieCardProps {
  slices: PieSlice[];
  sites: SiteStats[];
  selected: SiteId | null;
  onSelect: (id: SiteId) => void;
}

export function TrafficPieCard({ slices, sites, selected, onSelect }: TrafficPieCardProps) {
  return (
    <article className="card">
      <h2 className="card-title">Tráfico por sitio</h2>
      <p className="card-subtitle">Elige un sitio para filtrar el ranking</p>
      <div className="pie-wrap">
        <svg viewBox="0 0 160 160" className="pie" role="img" aria-label="Dona de visitas por sitio">
          <circle cx="80" cy="80" r={PIE_RADIUS} fill="none" stroke="var(--bg-subtle)" strokeWidth="28" />
          <g transform="rotate(-90 80 80)">
            {slices.map((slice) => (
              <circle
                key={slice.id}
                cx="80"
                cy="80"
                r={PIE_RADIUS}
                fill="none"
                stroke={slice.color}
                strokeWidth="28"
                strokeDasharray={`${slice.dash} ${PIE_CIRCUMFERENCE - slice.dash}`}
                strokeDashoffset={slice.offset}
                opacity={selected && selected !== slice.id ? 0.25 : 1}
                onClick={() => onSelect(slice.id)}
              >
                <title>{`${slice.name}: ${slice.views} visitas (${slice.pct.toFixed(1)} %)`}</title>
              </circle>
            ))}
          </g>
        </svg>
        <ul className="legend">
          {sites.map((site) => (
            <li key={site.id}>
              <button
                type="button"
                className={selected === site.id ? 'active' : ''}
                aria-pressed={selected === site.id}
                onClick={() => onSelect(site.id)}
              >
                <span className="color-dot" style={{ background: SITE_COLORS[site.id] }} />
                <span className="legend-name">{site.name}</span>
                <strong>{formatService.number(site.views)}</strong>
                <small>{formatService.percent(site.share)}</small>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </article>
  );
}
