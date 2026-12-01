'use strict';

// Acción extra para el CMS: despublicar un post (la API REST de Strapi 5 no la trae).
module.exports = {
  routes: [
    {
      method: 'POST',
      path: '/posts/:id/unpublish',
      handler: 'post.unpublish',
      config: {},
    },
  ],
};
