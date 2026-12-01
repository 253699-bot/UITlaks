import '@landing/view/landing.css';
import type { AppRoute } from '@core/model/app.model';
import { useLandingViewModel } from '@landing/viewmodel/useLandingViewModel';

interface LandingViewProps {
  isSignedIn: boolean;
  onNavigate: (route: AppRoute) => void;
}

const PREVIEW_BARS = [38, 52, 44, 68, 61, 80, 74];

export function LandingView({ isSignedIn, onNavigate }: LandingViewProps) {
  const { content, pieces } = useLandingViewModel();
  const enter = () => onNavigate(isSignedIn ? 'dashboard' : 'login');

  return (
    <div className="landing">
      <header className="landing-topbar">
        <span className="brand">
          <span className="brand-icon">UI</span> UI Talks CMS
        </span>
        <nav aria-label="Secciones">
          <a href="#funciones" onClick={(event) => { event.preventDefault(); document.getElementById('funciones')?.scrollIntoView({ behavior: 'smooth' }); }}>Funciones</a>
          <a href="#metricas" onClick={(event) => { event.preventDefault(); document.getElementById('metricas')?.scrollIntoView({ behavior: 'smooth' }); }}>Métricas</a>
          <button type="button" className="btn btn-primary btn-sm" onClick={enter}>
            {isSignedIn ? 'Ir al panel' : 'Iniciar sesión'}
          </button>
        </nav>
      </header>

      <main>
        <section className="landing-hero">
          <p className="landing-kicker">{content.heroKicker}</p>
          <h1>{content.heroTitle}</h1>
          <p className="landing-lead">{content.heroDescription}</p>
          <div className="landing-actions">
            <button type="button" className="btn btn-primary landing-cta" onClick={enter}>
              {content.primaryCtaLabel}
            </button>
            <a className="btn landing-cta" href={content.secondaryCtaUrl} target="_blank" rel="noreferrer">
              {content.secondaryCtaLabel}
            </a>
          </div>
        </section>

        <section className="landing-section" aria-labelledby="administra">
          <h2 id="administra">Lo que administra</h2>
          <div className="landing-pieces">
            {pieces.map((piece, index) => (
              <a key={piece.id} className="landing-piece" href={piece.href} target={piece.href.startsWith('#') ? undefined : '_blank'} rel="noreferrer">
                <span className="landing-piece-number">0{index + 1}</span>
                <strong>{piece.name}</strong>
                <span>{piece.description}</span>
              </a>
            ))}
          </div>
        </section>

        <section className="landing-section" id="funciones" aria-labelledby="funciones-title">
          <h2 id="funciones-title">{content.featuresTitle}</h2>
          <div className="landing-features">
            {content.features.map((feature) => (
              <article key={feature.title} className="landing-feature">
                <h3>{feature.title}</h3>
                <p>{feature.description}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="landing-section landing-metrics" id="metricas" aria-labelledby="metricas-title">
          <div>
            <h2 id="metricas-title">{content.metricsTitle}</h2>
            <p>{content.metricsDescription}</p>
            <ul>
              <li>Visitas y visitantes únicos por periodo</li>
              <li>Tiempo de permanencia y tasa de rebote</li>
              <li>Tráfico por sitio y ranking de páginas</li>
              <li>Origen de las visitas y dispositivos</li>
            </ul>
          </div>
          <div className="landing-preview" aria-hidden="true">
            <div className="landing-preview-kpis">
              <span><small>Visitas</small><strong>1.2k</strong></span>
              <span><small>Únicos</small><strong>860</strong></span>
              <span><small>Permanencia</small><strong>2:14</strong></span>
            </div>
            <div className="landing-preview-bars">
              {PREVIEW_BARS.map((value, index) => (
                <span key={index} style={{ height: `${value}%` }} />
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <span>{content.footerText}</span>
        <button type="button" className="btn btn-sm" onClick={enter}>
          {content.primaryCtaLabel}
        </button>
      </footer>
    </div>
  );
}
