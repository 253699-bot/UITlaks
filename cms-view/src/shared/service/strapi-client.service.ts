import { HttpError } from '@shared/model/shared.model';
import { appConfig } from '@shared/service/config.service';

type Query = Record<string, string | number | boolean | undefined>;

interface RequestOptions {
  token?: string | null;
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  query?: Query;
  body?: unknown;
  signal?: AbortSignal;
}

function buildUrl(path: string, query?: Query): string {
  const url = new URL(`/api${path}`, appConfig.strapiUrl);
  Object.entries(query || {}).forEach(([key, value]) => {
    if (value !== undefined) url.searchParams.set(key, String(value));
  });
  return url.toString();
}

async function readError(response: Response): Promise<string> {
  try {
    const payload = await response.json();
    return payload?.error?.message || response.statusText;
  } catch {
    return response.statusText;
  }
}

/** Cliente HTTP mínimo para la API REST de Strapi 5 (headless). */
export const strapiClient = {
  async request<T>(path: string, { token, method = 'GET', query, body, signal }: RequestOptions = {}): Promise<T> {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body !== undefined) headers['Content-Type'] = 'application/json';

    let response: Response;
    try {
      response = await fetch(buildUrl(path, query), {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal,
      });
    } catch (error) {
      if ((error as Error).name === 'AbortError') throw error;
      throw new HttpError(0, 'No se pudo conectar con Strapi. Puede estar despertando (Render tarda ~1 min).');
    }

    if (!response.ok) {
      const message = await readError(response);
      if (response.status === 401 || response.status === 403) {
        throw new HttpError(response.status, 'El token no tiene permiso. Usa un API token de acceso total.');
      }
      throw new HttpError(response.status, message || `Error ${response.status}`);
    }
    if (response.status === 204) return undefined as T;
    return (await response.json()) as T;
  },
};
