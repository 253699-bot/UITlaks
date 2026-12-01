import type { AdminModuleId, AppRoute, Session } from '@core/model/app.model';
import { ADMIN_MODULES } from '@core/model/app.model';
import type { ThemeMode } from '@shared/model/shared.model';

const THEME_KEY = 'uitalks_cms_theme_v1';
const SESSION_KEY = 'uitalks_cms_session_v1';

const ROUTES: Record<string, AppRoute> = {
  '': 'landing',
  login: 'login',
  dashboard: 'dashboard',
  contenido: 'content',
};

export const coreStorageService = {
  loadTheme(): ThemeMode {
    try {
      return window.localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  },

  saveTheme(theme: ThemeMode): void {
    try {
      window.localStorage.setItem(THEME_KEY, theme);
    } catch {
      // Sin espacio de almacenamiento: el tema solo dura esta visita.
    }
    document.documentElement.dataset.theme = theme;
  },

  /** El token vive en sessionStorage: se borra al cerrar la pestaña. */
  loadSession(): Session | null {
    try {
      const raw = window.sessionStorage.getItem(SESSION_KEY);
      const parsed = raw ? (JSON.parse(raw) as Session) : null;
      return parsed?.token ? parsed : null;
    } catch {
      return null;
    }
  },

  saveSession(session: Session | null): void {
    try {
      if (session) window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
      else window.sessionStorage.removeItem(SESSION_KEY);
    } catch {
      // Ignorado: la sesión seguirá en memoria.
    }
  },

  resolveRoute(): AppRoute {
    const hash = window.location.hash.replace(/^#\/?/, '').split('/')[0];
    return ROUTES[hash] ?? 'landing';
  },

  hashFor(route: AppRoute): string {
    const entry = Object.entries(ROUTES).find(([, value]) => value === route);
    return `#/${entry ? entry[0] : ''}`;
  },

  isAdmin(route: AppRoute): route is AdminModuleId {
    return (ADMIN_MODULES as AppRoute[]).includes(route);
  },
};
