import type { MetricTotals } from '@dashboard/model/dashboard.model';
import { formatService } from '@shared/service/format.service';

function Trend({ value, invert = false, suffix = '%' }: { value: number; invert?: boolean; suffix?: string }) {
  const good = invert ? value < 0 : value > 0;
  const label = suffix === '%' ? formatService.delta(value) : `${value > 0 ? '+' : ''}${value} pts`;
  return <span className={`trend-badge ${value === 0 ? '' : good ? 'up' : 'down'}`}>{label}</span>;
}

export function SummaryQuadrants({ totals, bots }: { totals: MetricTotals; bots: number }) {
  const items = [
    { label: 'Visitas', value: formatService.number(totals.views), trend: <Trend value={totals.deltaViews} /> },
    { label: 'Visitantes únicos', value: formatService.number(totals.visitors), trend: <Trend value={totals.deltaVisitors} /> },
    { label: 'Permanencia media', value: formatService.duration(totals.avgDwellSec), trend: <Trend value={totals.deltaDwell} /> },
    { label: 'Tasa de rebote', value: formatService.percent(totals.bounceRate), trend: <Trend value={totals.deltaBounce} invert suffix="pts" /> },
  ];

  return (
    <div className="kpi-row">
      {items.map((item) => (
        <article key={item.label} className="card kpi">
          <span className="kpi-label">{item.label}</span>
          <strong className="kpi-value">{item.value}</strong>
          <span className="kpi-foot">{item.trend} vs. periodo anterior</span>
        </article>
      ))}
      <p className="kpi-note">
        {formatService.number(totals.sessions)} sesiones · {formatService.number(bots)} visitas de bots excluidas
      </p>
    </div>
  );
}
