import type { TimelinePoint } from '@dashboard/model/dashboard.model';
import { dashboardDataService } from '@dashboard/service/dashboard-data.service';
import { formatService } from '@shared/service/format.service';

export function TimelineCard({ points }: { points: TimelinePoint[] }) {
  const max = dashboardDataService.maxOf(points.map((point) => point.views));
  const step = Math.max(1, Math.ceil(points.length / 8));

  return (
    <article className="card span-2">
      <h2 className="card-title">Visitas en el tiempo</h2>
      <p className="card-subtitle">Pico: {formatService.number(max)} visitas</p>
      <div className="timeline" role="img" aria-label="Gráfica de barras de visitas por periodo">
        {points.map((point, index) => (
          <div key={point.label} className="timeline-col" title={`${point.label}: ${point.views} visitas, ${point.visitors} únicos`}>
            <span className="timeline-bar" style={{ height: `${(point.views / max) * 100}%` }} />
            <small>{index % step === 0 ? point.label.slice(-5) : ''}</small>
          </div>
        ))}
      </div>
    </article>
  );
}
