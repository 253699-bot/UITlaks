'use strict';

const { factories } = require('@strapi/strapi');

module.exports = factories.createCoreController('api::post.post', () => ({
  async find(ctx) {
    const filters = ctx.query.filters || {};
    ctx.query = {
      ...ctx.query,
      status: 'published',
      filters: {
        $and: [filters, { archivedAt: { $null: true } }],
      },
    };
    return super.find(ctx);
  },

  async findOne(ctx) {
    ctx.query = { ...ctx.query, status: 'published' };
    const response = await super.findOne(ctx);
    if (response?.data?.archivedAt) return ctx.notFound();
    return response;
  },
}));
