'use strict';

const { factories } = require('@strapi/strapi');
const { canReadDrafts } = require('../../../utils/auth');

module.exports = factories.createCoreController('api::landing-producto.landing-producto', () => ({
  async find(ctx) {
    if (!canReadDrafts(ctx)) ctx.query = { ...ctx.query, status: 'published' };
    return super.find(ctx);
  },
}));
