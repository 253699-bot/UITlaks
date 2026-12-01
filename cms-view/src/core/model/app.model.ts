export type PublicRoute = 'landing' | 'login';
export type AdminModuleId = 'dashboard' | 'content';
export type AppRoute = PublicRoute | AdminModuleId;

export const ADMIN_MODULES: AdminModuleId[] = ['dashboard', 'content'];

export interface Session {
  token: string;
  startedAt: string;
}
