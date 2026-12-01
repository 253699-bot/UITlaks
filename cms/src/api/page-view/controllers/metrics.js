'use strict';

const {
  buildSummary,
  classifyDevice,
  documentMetrics,
  isBot,
  parseEvent,
  periodRange,
  visitorHash,
} = require('../../../utils/metrics');

const UID = 'api::page-view.page-view';
const MAX_ROWS = 50000;
const FIELDS = ['site', 'path', 'title', 'referrer', 'visitorHash', 'sessionId', 'dwellSec', 'device', 'isBot', 'occurredAt'];

/**
 * Baliza universal. Se instala en cualquier página con:
 *   <script src="https://<cms>/api/metrics/beacon.js" data-site="blog" defer></script>
 * No usa cookies: la sesión vive en sessionStorage y el visitante se calcula en el servidor.
 */
const BEACON = `(function () {
  var script = document.currentScript;
  if (!script || navigator.doNotTrack === '1') return;
  var endpoint = new URL('/api/metrics/collect', script.src).href;
  var site = script.getAttribute('data-site') || 'auto';
  if (site === 'auto') {
    site = /sobre-mi/.test(location.pathname) ? 'landing-profesional'
      : /producto/.test(location.pathname) ? 'landing-producto' : 'blog';
  }
  function id() {
    var bytes = new Uint8Array(12);
    (window.crypto || window.msCrypto).getRandomValues(bytes);
    return Array.prototype.map.call(bytes, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
  }
  var sessionId;
  try {
    sessionId = sessionStorage.getItem('uitalks_sid') || id();
    sessionStorage.setItem('uitalks_sid', sessionId);
  } catch (e) { sessionId = id(); }
  function send(payload) {
    var body = new URLSearchParams({ data: JSON.stringify(payload) });
    if (navigator.sendBeacon && navigator.sendBeacon(endpoint, body)) return;
    fetch(endpoint, { method: 'POST', body: body, keepalive: true, mode: 'cors' }).catch(function () {});
  }
  var current = null;
  var visibleSince = 0;
  var visibleMs = 0;
  function leave() {
    if (!current) return;
    if (visibleSince) visibleMs += Date.now() - visibleSince;
    visibleSince = 0;
    send({ type: 'leave', viewId: current, dwellSec: Math.round(visibleMs / 1000) });
  }
  function view() {
    if (current) leave();
    current = id();
    visibleMs = 0;
    visibleSince = document.visibilityState === 'visible' ? Date.now() : 0;
    var path = location.pathname + (location.hash && location.hash.length > 1 ? location.hash : '');
    send({
      type: 'pageview', viewId: current, sessionId: sessionId, site: site, path: path,
      title: document.title, referrer: document.referrer
    });
  }
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') { leave(); }
    else if (current && !visibleSince) { visibleSince = Date.now(); }
  });
  window.addEventListener('pagehide', leave);
  window.addEventListener('hashchange', view);
  window.uitalksMetrics = { track: view };
  view();
})();
`;

function clientIp(ctx) {
  const forwarded = ctx.request.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded) return forwarded.split(',')[0].trim();
  return ctx.request.ip || '';
}

function salt() {
  const env = process.env.METRICS_SALT || (process.env.APP_KEYS || '').split(',')[0];
  return env || 'uitalks-dev-salt';
}

async function rowsBetween(from, to) {
  return strapi.db.query(UID).findMany({
    select: FIELDS,
    where: { occurredAt: { $gte: from, $lt: to } },
    orderBy: { occurredAt: 'desc' },
    limit: MAX_ROWS,
  });
}

module.exports = {
  async beacon(ctx) {
    ctx.set('Content-Type', 'application/javascript; charset=utf-8');
    ctx.set('Cache-Control', 'public, max-age=3600');
    ctx.set('Cross-Origin-Resource-Policy', 'cross-origin');
    ctx.body = BEACON;
  },

  async collect(ctx) {
    const event = parseEvent(ctx.request.body);
    if (!event) return ctx.badRequest('Evento de métricas inválido.');

    if (event.type === 'leave') {
      const existing = await strapi.db.query(UID).findOne({ where: { viewId: event.viewId }, select: ['id', 'dwellSec'] });
      if (existing && event.dwellSec > (existing.dwellSec || 0)) {
        await strapi.db.query(UID).update({ where: { id: existing.id }, data: { dwellSec: event.dwellSec } });
      }
      ctx.status = 204;
      return;
    }

    const userAgent = String(ctx.request.headers['user-agent'] || '');
    const now = new Date();
    const exists = await strapi.db.query(UID).findOne({ where: { viewId: event.viewId }, select: ['id'] });
    if (!exists) {
      await strapi.db.query(UID).create({
        data: {
          viewId: event.viewId,
          site: event.site,
          path: event.path,
          title: event.title,
          referrer: event.referrer,
          sessionId: event.sessionId,
          visitorHash: visitorHash({ ip: clientIp(ctx), userAgent, salt: salt(), day: now.toISOString().slice(0, 10) }),
          device: classifyDevice(userAgent),
          isBot: isBot(userAgent),
          dwellSec: 0,
          occurredAt: now,
        },
      });
    }
    ctx.status = 204;
  },

  async summary(ctx) {
    const range = periodRange(String(ctx.query.period || '1w'));
    const [rows, previousRows] = await Promise.all([
      rowsBetween(range.from, range.to),
      rowsBetween(range.previousFrom, range.from),
    ]);
    ctx.body = buildSummary({ rows, previousRows, period: range.period, now: range.to });
  },

  async document(ctx) {
    const documentId = String(ctx.params.id || '').slice(0, 240);
    const path = documentId.startsWith('/') ? documentId : `/${documentId}`;
    const rows = await strapi.db.query(UID).findMany({
      select: FIELDS,
      where: { path: { $startsWith: path } },
      limit: MAX_ROWS,
    });
    ctx.body = documentMetrics(documentId, rows);
  },
};
