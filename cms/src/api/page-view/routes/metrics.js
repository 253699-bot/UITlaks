'use strict';

/**
 * Rutas de métricas de navegación, siguiendo el contrato de metrics-navigation:
 *  - GET  /api/metrics/beacon.js            baliza universal (pública)
 *  - POST /api/metrics/collect              ingesta de eventos (pública)
 *  - GET  /api/metrics/summary?period=1w    tablero del CMS (token de acceso total)
 *  - GET  /api/metrics/documents/:id        métricas de un documento (token)
 */
module.exports = {
  routes: [
    {
      method: 'GET',
      path: '/metrics/beacon.js',
      handler: 'metrics.beacon',
      config: { auth: false },
    },
    {
      method: 'POST',
      path: '/metrics/collect',
      handler: 'metrics.collect',
      config: { auth: false },
    },
    {
      method: 'GET',
      path: '/metrics/summary',
      handler: 'metrics.summary',
      // Requiere token: el CMS usa uno de acceso total.
      config: {},
    },
    {
      method: 'GET',
      path: '/metrics/documents/:id',
      handler: 'metrics.document',
      // Requiere token: el CMS usa uno de acceso total.
      config: {},
    },
  ],
};
