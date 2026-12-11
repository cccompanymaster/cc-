import redirects from './redirects.json' with { type: 'json' };

export default {
  fetch(request) {
    const url = new URL(request.url);
    const path = redirects[url.pathname];
    if (url.host === 'noahgroup.co.kr' && path && (request.method === 'GET' || request.method === 'HEAD')) {
      url.protocol = 'https:';
      url.pathname = path;
      return Response.redirect(url.href, 301);
    }
    // Cloudflare matches queries with a trailing wildcard, which also matches path suffixes.
    return fetch(request);
  },
};
