const trimSlash = (value: string) => value.replace(/\/+$/, '');

export const appConfig = {
  strapiUrl: trimSlash(import.meta.env.VITE_STRAPI_URL || 'http://localhost:1337'),
  blogUrl: trimSlash(import.meta.env.VITE_BLOG_URL || 'https://uitalks-blog.vercel.app'),
  get strapiAdminUrl() {
    return `${this.strapiUrl}/admin`;
  },
};
