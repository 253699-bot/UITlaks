import type { ReactNode } from 'react';
import '@core/view/app-shell.css';
import type { AdminModuleId, AppRoute } from '@core/model/app.model';
import { appConfig } from '@shared/service/config.service';
import { IconChart, IconExternal, IconFile, IconHome, IconLogout, IconTheme } from '@shared/view/SvgIcons';

interface AppShellProps {
  active: AdminModuleId;
  onNavigate: (route: AppRoute) => void;
  onToggleTheme: () => void;
  onSignOut: () => void;
  children: ReactNode;
}

const NAV_ITEMS = [
  { id: 'dashboard' as const, label: 'Dashboard', description: 'Métricas de navegación', icon: IconChart },
  { id: 'content' as const, label: 'Contenido', description: 'Blog, landings y CMS', icon: IconFile },
];

export function AppShell({ active, onNavigate, onToggleTheme, onSignOut, children }: AppShellProps) {
  return (
    <div className="app-shell">
      <aside className="app-nav" aria-label="Navegación del CMS">
        <button type="button" className="brand app-nav-brand" onClick={() => onNavigate('landing')}>
          <span className="brand-icon">UI</span>
          <span>UI Talks CMS</span>
        </button>

        <nav className="app-nav-list">
          {NAV_ITEMS.map(({ id, label, description, icon: Icon }) => (
            <button
              key={id}
              type="button"
              className={`app-nav-item ${active === id ? 'active' : ''}`}
              aria-current={active === id ? 'page' : undefined}
              onClick={() => onNavigate(id)}
            >
              <Icon />
              <span>
                <strong>{label}</strong>
                <small>{description}</small>
              </span>
            </button>
          ))}
        </nav>

        <div className="app-nav-footer">
          <button type="button" className="app-nav-link" onClick={() => onNavigate('landing')}>
            <IconHome /> Landing del CMS
          </button>
          <a className="app-nav-link" href={appConfig.blogUrl} target="_blank" rel="noreferrer">
            <IconExternal /> Ver el blog
          </a>
          <a className="app-nav-link" href={appConfig.strapiAdminUrl} target="_blank" rel="noreferrer">
            <IconExternal /> Strapi (avanzado)
          </a>
          <button type="button" className="app-nav-link" onClick={onToggleTheme}>
            <IconTheme /> Cambiar tema
          </button>
          <button type="button" className="app-nav-link" onClick={onSignOut}>
            <IconLogout /> Cerrar sesión
          </button>
        </div>
      </aside>
      <main className="app-main">{children}</main>
    </div>
  );
}
