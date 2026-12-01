'use strict';

const { factories } = require('@strapi/strapi');
const { canReadDrafts } = require('../../../utils/auth');

module.exports = factories.createCoreController('api::post.post', () => ({
  async find(ctx) {
    // El CMS (token de acceso total) ve borradores y archivados para administrarlos.
    if (canReadDrafts(ctx)) return super.find(ctx);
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
    if (canReadDrafts(ctx)) return super.findOne(ctx);
    ctx.query = { ...ctx.query, status: 'published' };
    const response = await super.findOne(ctx);
    if (response?.data?.archivedAt) return ctx.notFound();
    return response;
  },

  async unpublish(ctx) {
    await strapi.documents('api::post.post').unpublish({ documentId: ctx.params.id });
    const draft = await strapi.documents('api::post.post').findOne({ documentId: ctx.params.id, status: 'draft' });
    if (!draft) return ctx.notFound();
    ctx.body = { data: { documentId: draft.documentId, publishedAt: null } };
  },
}));
