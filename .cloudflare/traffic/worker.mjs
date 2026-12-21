import { DurableObject } from 'cloudflare:workers';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { dashboard, labels } from './dashboard.mjs';

const host = 'noahgroup.co.kr';
const origin = 'https://' + host;
const publicEvents = new Set(['view', 'lead', 'purchase']);
const headers = { 'Cache-Control': 'no-store, private', 'X-Robots-Tag': 'noindex, nofollow', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' };
const reply = (message, status = 200, extra = {}) => new Response(message, { status, headers: {...headers, ...extra} });
const dayMs = 86400000;
export const kstDay = (now = Date.now()) => new Date(now + 9 * 3600000).toISOString().slice(0, 10);
const realDay = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && new Date(s + 'T00:00:00Z').toJSON()?.slice(0, 10) === s;

let keySet, keyIssuer;
async function authorized(request, env) {
  const token = request.headers.get('Cf-Access-Jwt-Assertion');
  if (!token || !/^[a-z0-9-]+\.cloudflareaccess\.com$/.test(env.ACCESS_TEAM_DOMAIN) || !/^[a-f0-9]{64}$/.test(env.ACCESS_AUD)) return false;
  const issuer = 'https://' + env.ACCESS_TEAM_DOMAIN;
  if (keyIssuer !== issuer) {
    keySet = createRemoteJWKSet(new URL(issuer + '/cdn-cgi/access/certs'));
    keyIssuer = issuer;
  }
  try {
    const { payload } = await jwtVerify(token, keySet, {
      issuer, audience: env.ACCESS_AUD, algorithms: ['RS256'], requiredClaims: ['exp', 'iat', 'sub']
    });
    return payload.type === 'app' && typeof payload.email === 'string' && payload.email.length > 0;
  } catch { return false; }
}

export function rangeOf(params, now = Date.now()) {
  const today = kstDay(now);
  const from = params.get('from') ?? kstDay(now - 6 * dayMs), to = params.get('to') ?? today;
  return realDay(from) && realDay(to) && from <= to && to <= today && Date.parse(to) - Date.parse(from) <= 365 * dayMs ? { from, to, today } : null;
}

export class TrafficCounters extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS counters (day TEXT, source TEXT, event TEXT, total INTEGER NOT NULL, PRIMARY KEY(day,source,event)) WITHOUT ROWID');
  }
  record(event, source) {
    this.sql.exec('INSERT INTO counters (day,source,event,total) VALUES (?,?,?,1) ON CONFLICT(day,source,event) DO UPDATE SET total=total+1', kstDay(), source, event);
  }
  summary(from, to) {
    const rows = this.sql.exec('SELECT day,source,event,total FROM counters WHERE day BETWEEN ? AND ? ORDER BY day DESC', from, to).toArray();
    const first = this.sql.exec('SELECT day FROM counters ORDER BY day LIMIT 1').toArray()[0]?.day ?? null;
    return { rows, first };
  }
}

export default {
  async fetch(request, env) {
    const u = new URL(request.url);
    if (u.hostname !== host) return reply(null, 404);
    if (u.pathname === '/events/site') {
      if (request.method !== 'POST') return reply(null, 405, {Allow:'POST'});
      if (u.search || request.headers.get('Origin') !== origin || (request.headers.has('Sec-Fetch-Site') && request.headers.get('Sec-Fetch-Site') !== 'same-origin')) return reply(null, 403);
      const length = Number(request.headers.get('Content-Length'));
      if (!Number.isInteger(length) || length < 1 || length > 32 || !/^text\/plain(;|$)/i.test(request.headers.get('Content-Type') || '')) return reply(null, 400);
      const parts = (await request.text()).split('|');
      const [event, source] = parts;
      if (parts.length !== 2 || !publicEvents.has(event) || !Object.hasOwn(labels, source)) return reply(null, 400);
      await env.COUNTERS.getByName('group').record(event, source);
      return reply(null, 204);
    }
    if (!['/admin/traffic','/admin/traffic/','/admin/traffic/data','/admin/traffic/google'].includes(u.pathname)) return reply(null, 404);
    if (request.method !== 'GET') return reply(null, 405, {Allow:'GET'});
    if (!await authorized(request, env)) return reply('노아그룹 통계는 운영자 인증 후 열립니다. Cloudflare Access 로그인과 이 앱의 운영자 권한을 확인해 주세요.', 403, {'Content-Type':'text/plain; charset=utf-8'});
    if (u.pathname === '/admin/traffic/google') return env.SEARCH.fetch('https://search.internal/' + u.search);
    const range = rangeOf(u.searchParams);
    if (!range) return reply('시작일부터 종료일까지 최대 366일을 선택해 주세요. 종료일은 오늘까지 선택할 수 있습니다.', 400, {'Content-Type':'text/plain; charset=utf-8'});
    const stats = await env.COUNTERS.getByName('group').summary(range.from, range.to);
    if (u.pathname.endsWith('/data')) return reply(JSON.stringify({...range,...stats}), 200, {'Content-Type':'application/json'});
    return reply(dashboard(range, stats), 200, {
      'Content-Type':'text/html; charset=utf-8',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"
    });
  }
};
