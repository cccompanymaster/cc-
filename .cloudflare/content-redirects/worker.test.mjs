import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import config from './wrangler.json' with { type: 'json' };
import redirects from './redirects.json' with { type: 'json' };
import worker from './worker.mjs';

const host = 'noahgroup.co.kr';

test('each canonical destination is in the sitemap and has one scoped source route', () => {
  const routes = Object.keys(redirects).map(path => `${host}${path}*`).sort();
  assert.deepEqual(config.routes.map(route => route.pattern).sort(), routes);
  assert.ok(config.routes.every(route => route.zone_name === host));
  const sitemapUrls = new Set();
  for (const section of ['articles', 'guide', 'column']) {
    const sitemap = readFileSync(new URL(`../../sitemap-${section}.xml`, import.meta.url), 'utf8');
    for (const match of sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)) sitemapUrls.add(match[1]);
  }
  for (const [source, destination] of Object.entries(redirects)) {
    assert.match(source, /^\/[a-z0-9-]+\.html$/);
    assert.ok(sitemapUrls.has(`https://${host}${destination}`), destination);
    assert.ok(!sitemapUrls.has(`https://${host}${source}`), source);
  }
});

test('each GET and HEAD redirects once to the canonical destination and preserves the query', () => {
  for (const [source, destination] of Object.entries(redirects)) {
    for (const method of ['GET', 'HEAD']) {
      const query = '?utm_source=bing&tag=a%2Fb&tag=c';
      const response = worker.fetch(new Request(`https://${host}${source}${query}`, { method }));
      assert.equal(response.status, 301);
      assert.equal(response.headers.get('Location'), `https://${host}${destination}${query}`);
    }
  }
});

test('other paths, hosts and methods reach the origin unchanged', async t => {
  const mock = t.mock.method(globalThis, 'fetch', async () => new Response('origin', { status: 404 }));
  for (const [url, method] of [
    [`https://${host}/dns-setup.html.backup`, 'GET'],
    [`https://${host}/guide/dns-setup.html`, 'GET'],
    [`https://${host}/not-a-real-article.html`, 'HEAD'],
    [`https://${host}/dns-setup.html`, 'POST'],
    ['https://example.com/dns-setup.html', 'GET'],
  ]) {
    const request = new Request(url, { method });
    assert.equal((await worker.fetch(request)).status, 404);
    assert.strictEqual(mock.mock.calls.at(-1).arguments[0], request);
  }
});
