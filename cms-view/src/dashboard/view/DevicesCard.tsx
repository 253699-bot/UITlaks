import type { MetricsSummary } from '@dashboard/model/dashboard.model';
import { formatService } from '@shared/service/format.service';

const DEVICE_LABELS = { desktop: 'Escritorio', mobile: 'Móvil', tablet: 'Tableta' } as const;

export function DevicesCard({ devices, bots }: Pick<MetricsSummary, 'devices' | 'bots'>) {
  const total = Object.values(devices).reduce((sum, value) => sum + value, 0);

  return (
    <article className="card">
      <h2 className="card-title">Dispositivos</h2>
      <p className="card-subtitle">Tipo de pantalla de las visitas humanas</p>
      <ul className="hbars">
        {(Object.keys(DEVICE_LABELS) as (keyof typeof DEVICE_LABELS)[]).map((key) => {
          const pct = total ? (devices[key] / total) * 100 : 0;
          return (
            <li key={key}>
              <div className="hbar-head">
                <span>{DEVICE_LABELS[key]}</span>
                <strong>{formatService.percent(pct)}</strong>
              </div>
              <div className="hbar-track">
                <span style={{ width: `${pct}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
      <p className="bots-note">
        <strong>{formatService.number(bots)}</strong> visitas de bots y agentes de IA detectadas y excluidas de las métricas.
      </p>
    </article>
  );
}
