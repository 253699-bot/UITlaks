'use strict';

const { factories } = require('@strapi/strapi');

module.exports = factories.createCoreController('api::landing-profesional.landing-profesional', () => ({
  async find(ctx) {
    ctx.query = { ...ctx.query, status: 'published' };
    return super.find(ctx);
  },
}));
