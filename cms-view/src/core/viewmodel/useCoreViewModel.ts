import { useCallback, useEffect, useState } from 'react';
import type { AppRoute, Session } from '@core/model/app.model';
import { coreStorageService } from '@core/service/core-storage.service';
import type { ThemeMode, ToastMessage } from '@shared/model/shared.model';

export function useCoreViewModel() {
  const [route, setRoute] = useState<AppRoute>(() => coreStorageService.resolveRoute());
  const [theme, setTheme] = useState<ThemeMode>(() => coreStorageService.loadTheme());
  const [session, setSession] = useState<Session | null>(() => coreStorageService.loadSession());
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => coreStorageService.saveTheme(theme), [theme]);
  useEffect(() => coreStorageService.saveSession(session), [session]);

  useEffect(() => {
    const onHashChange = () => setRoute(coreStorageService.resolveRoute());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Las rutas del panel exigen sesión; sin ella se pide el token.
  const effectiveRoute: AppRoute = coreStorageService.isAdmin(route) && !session ? 'login' : route;

  const navigate = useCallback((next: AppRoute) => {
    window.location.hash = coreStorageService.hashFor(next);
    setRoute(next);
    window.scrollTo({ top: 0 });
  }, []);

  const notify = useCallback((text: string, tone: 'info' | 'error' = 'info') => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, text, tone }]);
    window.setTimeout(() => setToasts((prev) => prev.filter((item) => item.id !== id)), 3200);
  }, []);

  const signIn = useCallback(
    (token: string) => {
      setSession({ token, startedAt: new Date().toISOString() });
      navigate('dashboard');
    },
    [navigate],
  );

  const signOut = useCallback(() => {
    setSession(null);
    navigate('landing');
  }, [navigate]);

  return {
    route: effectiveRoute,
    theme,
    session,
    toasts,
    navigate,
    notify,
    signIn,
    signOut,
    toggleTheme: () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark')),
  };
}
