'use strict';

const { factories } = require('@strapi/strapi');

module.exports = factories.createCoreController('api::blog-settings.blog-settings', () => ({
  async find(ctx) {
    ctx.query = { ...ctx.query, status: 'published' };
    return super.find(ctx);
  },
}));
