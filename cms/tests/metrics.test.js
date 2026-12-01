'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { buildSummary, documentMetrics, isBot, parseEvent, visitorHash } = require('../src/utils/metrics');

const now = new Date('2026-12-01T12:00:00Z');
const row = (over) => ({
  site: 'blog', path: '/', title: 'Inicio', referrer: '', visitorHash: 'v1', sessionId: 's1',
  dwellSec: 30, device: 'desktop', isBot: false, occurredAt: new Date('2026-11-30T10:00:00Z'), ...over,
});

test('parseEvent acepta pageview en formulario y rechaza sitios desconocidos', () => {
  const ok = parseEvent({ data: JSON.stringify({ type: 'pageview', viewId: 'abcdefgh1234', sessionId: 'sess12345678', site: 'blog', path: '/articulos.html#tokens', title: 'Tokens' }) });
  assert.equal(ok.site, 'blog');
  assert.equal(ok.path, '/articulos.html#tokens');
  assert.equal(parseEvent({ type: 'pageview', viewId: 'abcdefgh1234', sessionId: 'sess12345678', site: 'otro', path: '/' }), null);
  assert.equal(parseEvent({ type: 'pageview', viewId: 'x', sessionId: 'sess12345678', site: 'blog', path: '/' }), null);
  assert.equal(parseEvent({ data: '{roto' }), null);
});

test('parseEvent limita el tiempo de permanencia', () => {
  assert.deepEqual(parseEvent({ type: 'leave', viewId: 'abcdefgh1234', dwellSec: 999999 }), { type: 'leave', viewId: 'abcdefgh1234', dwellSec: 7200 });
  assert.equal(parseEvent({ type: 'leave', viewId: 'abcdefgh1234', dwellSec: -3 }), null);
});

test('isBot y visitorHash', () => {
  assert.equal(isBot('Mozilla/5.0 (compatible; GPTBot/1.0)'), true);
  assert.equal(isBot('Mozilla/5.0 (Windows NT 10.0) Chrome/130'), false);
  const a = visitorHash({ ip: '1.1.1.1', userAgent: 'ua', salt: 's', day: '2026-12-01' });
  assert.equal(a, visitorHash({ ip: '1.1.1.1', userAgent: 'ua', salt: 's', day: '2026-12-01' }));
  assert.notEqual(a, visitorHash({ ip: '1.1.1.1', userAgent: 'ua', salt: 's', day: '2026-12-02' }));
  assert.equal(a.length, 32);
});

test('buildSummary calcula totales, rebote, sitios y ranking sin contar bots', () => {
  const rows = [
    row({}),
    row({ path: '/articulos.html', title: 'Artículos', dwellSec: 90 }),
    row({ site: 'landing-producto', path: '/producto.html', visitorHash: 'v2', sessionId: 's2', dwellSec: 0, device: 'mobile', referrer: 'https://www.google.com/' }),
    row({ visitorHash: 'bot', sessionId: 'sb', isBot: true }),
  ];
  const summary = buildSummary({ rows, previousRows: [row({})], period: '1w', now });
  assert.equal(summary.totals.views, 3);
  assert.equal(summary.totals.visitors, 2);
  assert.equal(summary.totals.sessions, 2);
  assert.equal(summary.totals.bounceRate, 50);
  assert.equal(summary.totals.avgDwellSec, 60);
  assert.equal(summary.totals.deltaViews, 200);
  assert.equal(summary.bots, 1);
  assert.equal(summary.sites.find((s) => s.id === 'blog').views, 2);
  assert.equal(summary.sites.find((s) => s.id === 'landing-cms').views, 0);
  assert.equal(summary.timeline.length, 7);
  assert.equal(summary.timeline.reduce((n, d) => n + d.views, 0), 3);
  assert.equal(summary.referrers[0].source, 'Directo');
  assert.ok(summary.referrers.some((r) => r.source === 'google.com'));
  assert.equal(summary.devices.mobile, 1);
  assert.equal(summary.topPages.length, 3);
});

test('buildSummary con periodo de 1 día usa 24 horas', () => {
  const summary = buildSummary({ rows: [row({ occurredAt: new Date('2026-12-01T11:30:00Z') })], period: '1d', now });
  assert.equal(summary.timeline.length, 24);
  assert.equal(summary.timeline[23].views, 1);
});

test('documentMetrics sigue el contrato de metrics-navigation', () => {
  const metrics = documentMetrics('/articulos.html#tokens', [row({}), row({ sessionId: 's2', visitorHash: 'v2' })]);
  assert.deepEqual(Object.keys(metrics), ['document_id', 'metric_reference_id', 'views_total', 'unique_visitors', 'avg_dwell_time_sec', 'bounce_rate_bp', 'post_lifecycle_stage']);
  assert.equal(metrics.views_total, 2);
  assert.equal(metrics.bounce_rate_bp, 10000);
});
