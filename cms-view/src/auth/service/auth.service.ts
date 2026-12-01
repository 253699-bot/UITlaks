import { strapiClient } from '@shared/service/strapi-client.service';

export const authService = {
  /**
   * Valida el API token de Strapi pidiendo el resumen de métricas.
   * Solo un token de acceso total puede leer métricas y borradores.
   */
  async verifyToken(token: string): Promise<void> {
    const clean = token.trim();
    if (clean.length < 20) throw new Error('El token parece incompleto.');
    await strapiClient.request('/metrics/summary', { token: clean, query: { period: '1d' } });
    await strapiClient.request('/posts', { token: clean, query: { status: 'draft', 'pagination[pageSize]': 1 } });
  },
};
