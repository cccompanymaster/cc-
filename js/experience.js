// Public-page measurements only. No input values, URLs, exception text or DOM labels in events.
(() => {
  'use strict';
  const src = new URL(document.currentScript.src);
  const project = src.searchParams.get('project');
  if (!project || window.top !== window || window.ccExperienceReady) return;
  const site = location.hostname.replace(/^www\./, '');
  const ark = site === 'selfmarketing.ai.kr';
  const noah = site === 'noahhomepage.co.kr';
  const key = ark ? 'cc_clarity_v1' : 'cc_ad_measure_v1';
  const excluded = /^\/(?:auth|account|admin|mypage|quote-consent|privacy|terms|payment|pay-result|404)(?:\/|\.html|$)/i;
  function allowed() {
    if (navigator.globalPrivacyControl || navigator.doNotTrack === '1' || excluded.test(location.pathname)) return false;
    if (/(?:[?&#])(?:q|query|search|term|keyword|token|[^=&]*token|code|name|phone|email|contact|oid|order_?id|tid|password|receipt)=|%40|@|01[016789][ -]?\d{3,4}[ -]?\d{4}/i.test(location.search + location.hash)) return false;
    try {
      const choice = localStorage.getItem(key);
      return noah ? choice !== 'no' : choice === 'yes';
    } catch (_) { return false; }
  }
  if (!allowed()) return;
  window.ccExperienceReady = true;

  // Mark form wrappers as well as dynamic dialogs and generated result text.
  const privateParts = 'form,dialog,[role="dialog"]:not(#showcase-intro),[contenteditable],.consult,.quote-done,.order-result,[autocomplete="tel"],[data-private]' +
    (ark ? ',header,nav,[role="status"],[data-sonner-toaster]' : '');
  function mask(root) {
    if (root.matches(privateParts)) root.setAttribute('data-clarity-mask', 'true');
    root.querySelectorAll(privateParts).forEach(el => el.setAttribute('data-clarity-mask', 'true'));
  }
  mask(document.body);
  if (ark && location.pathname.startsWith('/tools/')) document.querySelector('main')?.setAttribute('data-clarity-mask', 'true');
  new MutationObserver(changes => {
    for (const change of changes) {
      for (const el of change.addedNodes) if (el.nodeType === 1) mask(el);
    }
  }).observe(document.body, { childList: true, subtree: true });

  let active = true;
  const once = new Set();
  const mark = (name, info = {}, unique = name) => {
    if (!active || !allowed() || (unique && once.has(unique))) return;
    if (unique) once.add(unique);
    try { window.gtag?.('event', name, { ...info, page_location: location.origin + location.pathname, page_referrer: '' }); } catch (_) {}
    // The two NOAH sites already forward GA4 event names to Clarity.
    if (!noah && site !== 'noahgroup.co.kr') window.clarity?.('event', name);
  };
  function consent(granted) {
    window.clarity('consentv2', { ad_Storage: 'denied', analytics_Storage: granted ? 'granted' : 'denied' });
  }
  function script(url, onload) {
    const tag = document.createElement('script');
    tag.async = true;
    tag.src = url;
    tag.referrerPolicy = 'no-referrer';
    if (onload) tag.onload = onload;
    document.head.appendChild(tag);
  }
  window.clarity = window.clarity || function () { (window.clarity.q = window.clarity.q || []).push(arguments); };
  consent(localStorage.getItem(key) === 'yes');
  script('https://www.clarity.ms/tag/' + encodeURIComponent(project));
  function onRoute() {
    once.clear();
    const next = allowed();
    if (ark && (!next || location.pathname.startsWith('/tools/'))) document.querySelector('main')?.setAttribute('data-clarity-mask', 'true');
    if (active !== next) {
      active = next;
      window.clarity(next ? 'start' : 'stop');
    }
  }
  window.addEventListener('cc-route', onRoute);
  window.addEventListener('pageshow', e => { if (e.persisted) onRoute(); });
  window.addEventListener('storage', e => {
    if ((e.key === key || e.key === null) && e.newValue !== 'yes') {
      active = false;
      consent(false);
      window.clarity('stop');
    }
  });

  const formType = el => {
    const form = el.closest('form');
    if (!form || form.closest('[role="search"]') || el.type === 'search') return '';
    const route = location.pathname.split('/')[1].replace(/\.html$/, '');
    if (form.querySelector('input[type="password"]')) return 'membership';
    if (form.id.includes('brochure')) return 'brochure';
    if (form.closest('.consult,.quote,.quick-consult') || site === 'xn--y43bx4q.kr') return 'quote';
    if (['shop','checkout'].includes(route)) return 'order';
    if (route === 'intake') return 'intake';
    return form.querySelector('textarea,input[type="tel"],input[type="email"]') ? 'inquiry' : '';
  };
  for (const [event, name] of [['input','ux_form_begin'],['invalid','ux_form_invalid'],['submit','ux_form_attempt']]) {
    document.addEventListener(event, e => {
      const kind = formType(e.target);
      if (kind) mark(name, { form_type: kind }, name + kind);
    }, true);
  }
  document.addEventListener('toggle', e => {
    if (e.target.matches('details[open]')) mark('detail_expand');
  }, true);
  document.addEventListener('click', e => {
    const link = e.target.closest('a[href]');
    if (!link) return;
    const host = link.hostname;
    if (noah || ark) {
      const channel = link.protocol === 'tel:' ? 'call' : host === 'pf.kakao.com' ? 'kakao' :
        host === 'talk.naver.com' ? 'naver_talk' : '';
      if (channel) mark('contact_' + channel, {}, '');
    }
    if (host === location.hostname && /^\/(column|columns|blog|articles|guide)\//.test(location.pathname)
      && !/^\/(column|columns|blog|articles|guide)(\/|$)/.test(link.pathname)) mark('content_to_service');
    if (noah && link.closest('#showcase-intro')) {
      const action = { how: 'showroom_inquiry', more: 'showroom_browse', visit: 'showroom_preview' }[link.dataset.sc];
      if (action) mark(action, {}, '');
    }
  }, true);
  let frame = 0;
  document.addEventListener('scroll', () => {
    if (frame || once.has('page_half')) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (scrollY > 20 && scrollY + innerHeight >= document.documentElement.scrollHeight / 2) mark('page_half');
    });
  }, { passive: true });
  window.addEventListener('error', e => {
    if (e.target === window && e.error) mark('page_js_error');
    else if (e.target instanceof HTMLImageElement) mark('page_image_error');
  }, true);
  window.addEventListener('unhandledrejection', () => mark('page_promise_error'));
  document.addEventListener('error', e => {
    if (e.target instanceof HTMLVideoElement) mark('page_video_error');
  }, true);

  // The Next.js storefront already has its own WebVitals component.
  if (!ark) script(new URL('web-vitals-5.1.0.js', src).href, () => {
    for (const name of ['LCP','INP','CLS','TTFB','FCP']) {
      window.webVitals?.['on' + name]?.(m => {
        mark(m.name, {
          value: Math.round(m.name === 'CLS' ? m.value * 1000 : m.value),
          metric_value: m.value, metric_rating: m.rating, non_interaction: true
        }, m.id);
      });
    }
  });
})();
