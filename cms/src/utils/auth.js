'use strict';

/**
 * El sitio estático se compila con un token de solo lectura y siempre recibe
 * contenido publicado. La app cms-view entra con un token de acceso total y
 * puede pedir borradores con ?status=draft para editarlos.
 */
function canReadDrafts(ctx) {
  // Solo los API tokens tienen "type"; full-access es el token de administración.
  return ctx.state?.auth?.credentials?.type === 'full-access';
}

module.exports = { canReadDrafts };
