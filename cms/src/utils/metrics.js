'use strict';

/**
 * Lógica pura de métricas de navegación (sin Strapi), para poder probarla con node --test.
 * Modelo inspirado en metrics-navigation: visitas, visitantes únicos (hash sin cookies),
 * tiempo de permanencia, rebote y clasificación de bots.
 */

const crypto = require('node:crypto');

const SITES = {
  blog: 'Blog',
  'landing-profesional': 'Landing profesional',
  'landing-producto': 'Landing de producto',
  'landing-cms': 'Landing del CMS',
};

const PERIODS = {
  '1d': { days: 1, label: 'Últimas 24 horas' },
  '1w': { days: 7, label: 'Últimos 7 días' },
  '1m': { days: 30, label: 'Últimos 30 días' },
  '3m': { days: 90, label: 'Últimos 90 días' },
};

const BOT_PATTERN =
  /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|headless|lighthouse|gptbot|chatgpt|claude|perplexity|bytespider|curl|wget|python-requests/i;
const ID_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;
const MAX_DWELL_SEC = 60 * 60 * 2;

function clip(value, max) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001f]/g, '').trim().slice(0, max);
}

function classifyDevice(userAgent = '') {
  if (/ipad|tablet/i.test(userAgent)) return 'tablet';
  if (/mobi|android|iphone/i.test(userAgent)) return 'mobile';
  return 'desktop';
}

function isBot(userAgent = '') {
  return !userAgent || BOT_PATTERN.test(userAgent);
}

/** Hash diario de IP + navegador con sal: cuenta visitantes únicos sin cookies ni guardar la IP. */
function visitorHash({ ip = '', userAgent = '', salt, day }) {
  return crypto.createHash('sha256').update(`${salt}|${day}|${ip}|${userAgent}`).digest('hex').slice(0, 32);
}

/** Valida y normaliza un evento recibido de la baliza. Devuelve null si no es válido. */
function parseEvent(raw) {
  let event = raw;
  if (event && typeof event.data === 'string') {
    try {
      event = JSON.parse(event.data);
    } catch {
      return null;
    }
  }
  if (typeof event === 'string') {
    try {
      event = JSON.parse(event);
    } catch {
      return null;
    }
  }
  if (!event || typeof event !== 'object') return null;

  const type = event.type === 'leave' ? 'leave' : event.type === 'pageview' ? 'pageview' : null;
  const viewId = clip(event.viewId, 64);
  if (!type || !ID_PATTERN.test(viewId)) return null;

  if (type === 'leave') {
    const dwell = Math.round(Number(event.dwellSec));
    if (!Number.isFinite(dwell) || dwell < 0) return null;
    return { type, viewId, dwellSec: Math.min(dwell, MAX_DWELL_SEC) };
  }

  const site = clip(event.site, 40);
  const sessionId = clip(event.sessionId, 64);
  const path = clip(event.path, 240);
  if (!SITES[site] || !ID_PATTERN.test(sessionId) || !path.startsWith('/')) return null;

  return {
    type,
    viewId,
    site,
    sessionId,
    path,
    title: clip(event.title, 200),
    referrer: clip(event.referrer, 240),
  };
}

function round(value, digits = 1) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function stats(rows) {
  const views = rows.length;
  const visitors = new Set(rows.map((row) => row.visitorHash)).size;
  const sessions = new Map();
  let dwellTotal = 0;
  let dwellCount = 0;
  for (const row of rows) {
    sessions.set(row.sessionId, (sessions.get(row.sessionId) || 0) + 1);
    if (row.dwellSec > 0) {
      dwellTotal += row.dwellSec;
      dwellCount += 1;
    }
  }
  const bounced = [...sessions.values()].filter((count) => count === 1).length;
  return {
    views,
    visitors,
    sessions: sessions.size,
    avgDwellSec: dwellCount ? Math.round(dwellTotal / dwellCount) : 0,
    bounceRate: sessions.size ? round((bounced / sessions.size) * 100) : 0,
  };
}

function delta(current, previous) {
  if (!previous) return current ? 100 : 0;
  return round(((current - previous) / previous) * 100);
}

function referrerHost(referrer) {
  if (!referrer) return 'Directo';
  try {
    return new URL(referrer).hostname.replace(/^www\./, '') || 'Directo';
  } catch {
    return 'Directo';
  }
}

function dayKey(date) {
  return new Date(date).toISOString().slice(0, 10);
}

/**
 * Construye el resumen del tablero a partir de las filas del periodo actual y el anterior.
 * Excluye bots de las métricas principales, pero informa cuántos hubo.
 */
function buildSummary({ rows, previousRows = [], period = '1w', now = new Date() }) {
  const config = PERIODS[period] || PERIODS['1w'];
  const humans = rows.filter((row) => !row.isBot);
  const previousHumans = previousRows.filter((row) => !row.isBot);
  const totals = stats(humans);
  const previous = stats(previousHumans);

  const sites = Object.entries(SITES).map(([id, name]) => {
    const siteRows = humans.filter((row) => row.site === id);
    const siteStats = stats(siteRows);
    const prevViews = previousHumans.filter((row) => row.site === id).length;
    return {
      id,
      name,
      ...siteStats,
      share: totals.views ? round((siteStats.views / totals.views) * 100) : 0,
      deltaViews: delta(siteStats.views, prevViews),
    };
  });

  const pages = new Map();
  for (const row of humans) {
    const key = `${row.site}|${row.path}`;
    if (!pages.has(key)) pages.set(key, { site: row.site, path: row.path, title: row.title || row.path, rows: [] });
    const page = pages.get(key);
    if (row.title) page.title = row.title;
    page.rows.push(row);
  }
  const topPages = [...pages.values()]
    .map(({ rows: pageRows, ...page }) => {
      const pageStats = stats(pageRows);
      return { ...page, views: pageStats.views, visitors: pageStats.visitors, avgDwellSec: pageStats.avgDwellSec };
    })
    .sort((a, b) => b.views - a.views || b.avgDwellSec - a.avgDwellSec)
    .slice(0, 10);

  const buckets = config.days <= 1 ? 24 : config.days;
  const bucketMs = config.days <= 1 ? 3600 * 1000 : 86400 * 1000;
  const start = new Date(now).getTime() - buckets * bucketMs;
  const timeline = Array.from({ length: buckets }, (_, index) => {
    const from = start + index * bucketMs;
    const label =
      config.days <= 1
        ? `${String(new Date(from + bucketMs).getUTCHours()).padStart(2, '0')}:00`
        : dayKey(from + bucketMs);
    return { label, views: 0, visitors: new Set() };
  });
  for (const row of humans) {
    const index = Math.floor((new Date(row.occurredAt).getTime() - start) / bucketMs);
    if (index >= 0 && index < buckets) {
      timeline[index].views += 1;
      timeline[index].visitors.add(row.visitorHash);
    }
  }

  const referrers = new Map();
  for (const row of humans) {
    const host = referrerHost(row.referrer);
    referrers.set(host, (referrers.get(host) || 0) + 1);
  }

  const devices = { desktop: 0, mobile: 0, tablet: 0 };
  for (const row of humans) if (devices[row.device] !== undefined) devices[row.device] += 1;

  return {
    period,
    periodLabel: config.label,
    generatedAt: new Date(now).toISOString(),
    totals: {
      ...totals,
      deltaViews: delta(totals.views, previous.views),
      deltaVisitors: delta(totals.visitors, previous.visitors),
      deltaDwell: delta(totals.avgDwellSec, previous.avgDwellSec),
      deltaBounce: round(totals.bounceRate - previous.bounceRate),
    },
    bots: rows.length - humans.length,
    sites,
    topPages,
    timeline: timeline.map(({ label, views, visitors }) => ({ label, views, visitors: visitors.size })),
    referrers: [...referrers.entries()]
      .map(([source, views]) => ({ source, views }))
      .sort((a, b) => b.views - a.views)
      .slice(0, 6),
    devices,
  };
}

/** Contrato REST de metrics-navigation: /api/v1/documents/{id}/metrics. */
function documentMetrics(documentId, rows) {
  const humans = rows.filter((row) => !row.isBot);
  const result = stats(humans);
  const ageDays = humans.length
    ? (Date.now() - Math.min(...humans.map((row) => new Date(row.occurredAt).getTime()))) / 86400000
    : 0;
  const stage = !humans.length ? 'SIN_DATOS' : ageDays < 7 ? 'LANZAMIENTO' : result.views > 100 ? 'CRECIMIENTO' : 'MADUREZ';
  return {
    document_id: documentId,
    metric_reference_id: `metric-ref-${crypto.createHash('sha1').update(documentId).digest('hex').slice(0, 8)}`,
    views_total: result.views,
    unique_visitors: result.visitors,
    avg_dwell_time_sec: result.avgDwellSec,
    bounce_rate_bp: Math.round(result.bounceRate * 100),
    post_lifecycle_stage: stage,
  };
}

function periodRange(period = '1w', now = new Date()) {
  const config = PERIODS[period] || PERIODS['1w'];
  const end = new Date(now).getTime();
  const span = config.days * 86400 * 1000;
  return {
    period: PERIODS[period] ? period : '1w',
    from: new Date(end - span),
    previousFrom: new Date(end - 2 * span),
    to: new Date(end),
  };
}

module.exports = {
  SITES,
  PERIODS,
  buildSummary,
  classifyDevice,
  documentMetrics,
  isBot,
  parseEvent,
  periodRange,
  visitorHash,
};
