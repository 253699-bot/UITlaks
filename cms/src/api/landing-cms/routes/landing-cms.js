'use strict';

const { factories } = require('@strapi/strapi');

// La landing del CMS es pública: se lee sin token desde la app cms-view.
module.exports = factories.createCoreRouter('api::landing-cms.landing-cms', {
  config: { find: { auth: false } },
});
