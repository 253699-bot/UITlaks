module.exports = ({ env }) => ({
  host: env('HOST', '0.0.0.0'),
  port: env.int('PORT', 1337),
  // URL pública del CMS en producción (por ejemplo https://uitalks-cms.onrender.com).
  url: env('PUBLIC_URL', ''),
  // Render y otros hostings atienden HTTPS en un proxy; Strapi debe confiar en él
  // para poder enviar cookies seguras del panel.
  proxy: { koa: env.bool('IS_PROXIED', false) },
  app: {
    keys: env.array('APP_KEYS'),
  },
});
