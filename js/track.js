/* 노아 측정 허브 — 광고 픽셀·Clarity는 아래 TAG_IDS에 ID만 넣으면 켜짐 (빈 값 = 꺼짐, 아무것도 불러오지 않음).
   ID를 바꾼 뒤: python3 .claude/build/tags/sync_tags.py → 보안 설정(CSP 메타)과 개인정보처리방침 8항이 같이 바뀜.
   (자동 배포 워크플로가 --check 로 확인하고, 어긋나면 배포를 멈춤)
   GA4는 각 페이지 <head>의 gtag가 그대로 담당하고, 페이지의 gtag('event', …) 중 아래 표에 있는 이벤트는
   켜진 광고 도구에도 그 도구의 이벤트 이름으로 같이 보냄. 이름·연락처·문의 내용은 어떤 도구로도 보내지 않음. */
(function () {
  'use strict';
  var TAG_IDS = {
    naver: 's_1343463083f7', // 네이버 공통키 wa: 검색광고 프리미엄 로그분석 AccountId 또는 네이버 애널리틱스 ID — 둘 중 하나만
    meta: '', // Meta 픽셀 ID
    kakao: '', // 카카오 픽셀 & SDK Track ID
    karrot: '', // 당근 전환 추적 코드 ID
    clarity: 'zuw0oy98rm' // Microsoft Clarity 프로젝트 ID
  };
  // 철회할 때만 이전 SDK를 종료하기 위해 새로고침합니다. 첫 선택은 현재 페이지에서 적용합니다.
  var adConsentKey = 'cc_ad_measure_v1', adChoice = '', adNames = ['naver', 'meta', 'kakao', 'karrot'];
  try { adChoice = localStorage.getItem(adConsentKey) || ''; } catch (_) {}
  var hasAdProvider = !!TAG_IDS.clarity || adNames.some(function(k) { return Boolean(TAG_IDS[k]); });
  function showAdChoice() {
    var privacy = /\/privacy(?:\.html|\/)?$/.test(location.pathname);
    if ((!hasAdProvider || adChoice) && !privacy) return;
    if (document.getElementById('cc-ad-choice')) return;
    if (!document.getElementById('cc-ad-choice-style')) {
      var style = document.createElement('link'); style.id = 'cc-ad-choice-style';
      style.rel = 'stylesheet'; style.href = '/css/ad-choice.css?v=04832b82'; document.head.appendChild(style);
    }
    var panel = document.createElement('section'); panel.id = 'cc-ad-choice';
    panel.className = privacy ? 'ad-choice-settings' : 'ad-choice-banner';
    panel.setAttribute('aria-labelledby', 'cookie-title');
    var title = document.createElement('strong');
    title.id = 'cookie-title'; title.className = 'cookie-title'; title.textContent = '쿠키 허용';
    panel.appendChild(title);
    if (!privacy) {
      var policy = document.createElement('a');
      policy.href = '/privacy.html#cookie-settings'; policy.textContent = '개인정보처리방침';
      panel.appendChild(policy);
    }
    function note(message, className) {
      var line = document.createElement('p');
      line.className = className; line.textContent = message;
      panel.appendChild(line);
      return line;
    }
    if (hasAdProvider) note('더 나은 고객 경험을 위해 화면 이용 분석과 광고 효과 측정에 쿠키를 허용해 주세요.', 'cookie-lead');
    else note('현재 광고 성과 측정용 쿠키는 사용하지 않아요.', 'cookie-purpose');
    if (privacy && (adChoice === 'yes' || adChoice === 'no')) {
      note(adChoice === 'yes' ? '현재 동의한 상태예요.' : '현재 거절한 상태예요.', 'cookie-status');
    }
    var error;
    if (hasAdProvider) [['yes', '동의'], ['no', '거절']].forEach(function(item) {
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = item[1]; b.disabled = adChoice === item[0];
      b.setAttribute('data-choice', item[0]);
      if (privacy) b.setAttribute('aria-pressed', String(b.disabled));
      b.onclick = function () {
        try { localStorage.setItem(adConsentKey, item[0]); }
        catch (_) {
          if (!error) {
            error = note('선택을 저장하지 못했어요. 브라우저의 사이트 데이터 설정을 확인해 주세요.', 'cookie-error');
            error.setAttribute('role', 'alert');
          }
          return;
        }
        var withdraw = adChoice === 'yes' && item[0] === 'no';
        adChoice = item[0];
        if (withdraw) { location.reload(); return; }
        panel.remove();
        startAds();
        if (privacy) showAdChoice();
      };
      panel.appendChild(b);
    });
    (privacy && document.getElementById('cookie-settings') || document.querySelector('main') || document.body).appendChild(panel);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',showAdChoice,{once:true}); else showAdChoice();

  var CONTACT = { meta: 'Contact' };
  var MAP = {
    generate_lead: { naver: 'lead', meta: 'Lead', kakao: 'participation', karrot: 'Lead' },
    purchase: { naver: 'purchase', meta: 'Purchase', kakao: 'purchase', karrot: 'Purchase' },
    contact_call: CONTACT, contact_kakao: CONTACT, contact_naver_talk: CONTACT
  };

  function load(src, onload) {
    var s = document.createElement('script');
    s.async = true; s.src = src;
    if (onload) s.onload = onload;
    document.head.appendChild(s);
  }
  function safely(run) { try { run(); } catch (e) { /* 태그 오류가 페이지를 멈추면 안 됨 */ } }

  var naverReady = false, naverQueue = [], kakaoQueue = [], karrotQueue = [];
  var adsStarted = false;
  function startAds() {
    if (adChoice !== 'yes' || adsStarted) return;
    adsStarted = true;
    if (TAG_IDS.clarity && /^(www\.)?noahgroup\.co\.kr$/.test(location.hostname) &&
        !/^\/(?:privacy|terms|admin|404)(?:\.html|\/|$)/.test(location.pathname)) {
      load('/js/experience.js?v=d37573026d&project=' + encodeURIComponent(TAG_IDS.clarity));
    }
    if (TAG_IDS.naver) load('https://wcs.naver.net/wcslog.js', function () {
      window.wcs_add = window.wcs_add || {};
      window.wcs_add.wa = TAG_IDS.naver;
      if (!window.wcs) return;
      window.wcs.inflow('noahgroup.co.kr');
      window.wcs_do();
      naverReady = true;
      while (naverQueue.length) window.wcs.trans(naverQueue.shift());
    });
    if (TAG_IDS.meta) {
      var fbq = window.fbq = function () { fbq.callMethod ? fbq.callMethod.apply(fbq, arguments) : fbq.queue.push(arguments); };
      if (!window._fbq) window._fbq = fbq;
      fbq.push = fbq; fbq.loaded = true; fbq.version = '2.0'; fbq.queue = [];
      fbq('init', TAG_IDS.meta);
      fbq('track', 'PageView');
      load('https://connect.facebook.net/en_US/fbevents.js');
    }
    if (TAG_IDS.kakao) load('https://t1.daumcdn.net/kas/static/kp.js', function () {
      if (!window.kakaoPixel) return;
      window.kakaoPixel(TAG_IDS.kakao).pageView();
      while (kakaoQueue.length) kakaoQueue.shift()();
    });
    if (TAG_IDS.karrot) load('https://karrot-pixel.business.daangn.com/0.2/karrot-pixel.umd.js', function () {
      if (!window.karrotPixel) return;
      window.karrotPixel.init(TAG_IDS.karrot);
      window.karrotPixel.track('ViewPage');
      while (karrotQueue.length) karrotQueue.shift()();
    });
  }
  startAds();
  // Clarity starts from the same explicit choice as the cookie panel.
  var siteHost = /^(www\.)?noahgroup\.co\.kr$/;
  var canCount = siteHost.test(location.hostname) && !navigator.webdriver &&
    navigator.globalPrivacyControl !== true && navigator.doNotTrack !== '1' &&
    location.pathname !== '/404.html';
  function channel(source, medium) {
    var s = String(source || '').toLowerCase(), m = String(medium || '').toLowerCase();
    if (/^(cpc|ppc|paid.*|display|cpm)$/.test(m)) return /^(naver|.*\.naver\.com|네이버)$/.test(s) ? 'naver_ad' : 'other_ad';
    if (m === 'ai' || /^(chatgpt|perplexity|claude|gemini|copilot|뤼튼|clova x|deepseek|grok)(\.|$)/.test(s) || /(^|\.)(chatgpt\.com|claude\.ai|perplexity\.ai|gemini\.google\.com|copilot\.microsoft\.com)$/.test(s)) return 'ai';
    if (m === 'social' || /(^|\.)(blog\.naver\.com|cafe\.naver\.com|instagram\.com|facebook\.com|youtube\.com|kakao\.com|x\.com|t\.co|tiktok\.com)$/.test(s)) return 'social';
    if (s === 'naver' || /(^|\.)naver\.com$/.test(s)) return 'naver_search';
    if (m === 'organic' || /(^|\.)(google\.[a-z.]+|daum\.net|bing\.com|duckduckgo\.com)$/.test(s)) return 'other_search';
    return !s || s === '(direct)' ? 'direct' : 'referral';
  }
  function sourceOfPage() {
    var q = new URLSearchParams(location.search);
    if (q.has('n_media') || q.has('n_query') || q.has('n_keyword')) return 'naver_ad';
    if (q.get('utm_source')) return channel(q.get('utm_source'), q.get('utm_medium'));
    if (q.has('gclid') || q.has('wbraid') || q.has('gbraid')) return 'other_ad';
    if (q.has('fbclid')) return 'social';
    var host = '';
    try { if (document.referrer) host = new URL(document.referrer).hostname; } catch (_) {}
    return siteHost.test(host) ? 'internal' : channel(host, '');
  }
  function count(event, source) {
    if (!canCount) return;
    fetch('/events/site', {
      method: 'POST', body: event + '|' + source, credentials: 'omit',
      referrerPolicy: 'no-referrer', keepalive: true
    }).catch(function () {});
  }
  var currentSource = canCount ? sourceOfPage() : 'direct';
  function countView() { count('view', currentSource); }
  if (document.prerendering) document.addEventListener('prerenderingchange', countView, {once:true});
  else countView();
  function countCompletion(event) {
    var attr = window.NOAH_SRC && window.NOAH_SRC.get();
    var last = attr && (attr.last || attr.first);
    count(event, last ? channel(last.s, last.m) : currentSource === 'internal' ? 'unknown' : currentSource);
  }

  function fanOut(name, params) {
    var map = MAP[name];
    params = params || {};
    var value = Number(params.value) || 0;
    if (name === 'generate_lead') {
      if (params.method !== 'inquiry_form' && params.method !== 'order_form') return;
      safely(function () { countCompletion('lead'); });
    } else if (name === 'purchase') {
      if (!Number.isSafeInteger(value) || value <= 0 || !/^NOAH-\d{14}-[0-9a-f]{8}$/.test(params.transaction_id || '')) return;
      safely(function () { countCompletion('purchase'); });
    }
    if (TAG_IDS.clarity && window.clarity) safely(function () { window.clarity('event', name); });
    if (!map || adChoice !== 'yes') return;
    if (TAG_IDS.naver && map.naver) {
      var conv = { type: map.naver };
      if (map.naver === 'purchase') {
        conv.value = String(value);
        conv.id = params.transaction_id;
      }
      safely(function () { naverReady ? window.wcs.trans(conv) : naverQueue.push(conv); });
    }
    if (TAG_IDS.meta && map.meta) safely(function () { window.fbq('track', map.meta, value ? { value: value, currency: 'KRW' } : {}); });
    if (TAG_IDS.kakao && map.kakao) {
      var k = function () { var px = window.kakaoPixel(TAG_IDS.kakao); if (map.kakao === 'purchase') px.purchase({ total_price: String(value), currency: 'KRW' }); else px[map.kakao](); };
      safely(function () { window.kakaoPixel ? k() : kakaoQueue.push(k); });
    }
    if (TAG_IDS.karrot && map.karrot) {
      var c = function () { window.karrotPixel.track(map.karrot, map.karrot === 'Purchase' ? { total_price: String(value) } : undefined); };
      safely(function () { window.karrotPixel ? c() : karrotQueue.push(c); });
    }
  }

  // 페이지의 gtag('event', 이름, 값)을 감싸서, GA4로 보내는 그대로 광고 도구에도 전달
  var original = window.gtag;
  window.gtag = function () {
    if (typeof original === 'function') original.apply(this, arguments);
    if (arguments[0] === 'event') fanOut(arguments[1], arguments[2]);
  };
  window.noahTrack = function (name, params) { window.gtag('event', name, params || {}); };
})();

/* 노아 공통 — GA4 클릭 이벤트 (문의 CTA·연락 채널)
   cta_click   : 문의 링크(contact.html·#contact)와 주요 CTA 버튼 — label·cta_location 포함
   contact_call / contact_kakao / contact_naver_talk / click_blog : 연락 채널
   cta_location: header·menu·bottom_bar·float·modal·content_cta·footer, 그 밖에는 섹션 id(없으면 첫 클래스) */
(function () {
  'use strict';
  function ev(name, params) { if (typeof gtag === 'function') gtag('event', name, params); }
  function where(a) {
    var m = a.closest('.topbar,#header,.gnb,#tbNav,.bottom-bar,.bottom-banner,.float-cta,.inquiry-modal,.cta,footer,section,article');
    if (!m) return 'other';
    if (m.matches('.topbar,#header,.gnb')) return 'header';
    if (m.id === 'tbNav') return 'menu';
    if (m.matches('.bottom-bar,.bottom-banner')) return 'bottom_bar';
    if (m.matches('.float-cta')) return 'float';
    if (m.matches('.inquiry-modal')) return 'modal';
    if (m.matches('.cta')) return 'content_cta';
    if (m.tagName === 'FOOTER') return 'footer';
    return m.id || m.classList[0] || m.tagName.toLowerCase();
  }
  var CTA = '.tb-link,.tbn-cta,.tbn-shortcut,.btn-gold,.btn2,.bb-btn,.bb-cta,.company-link,.btn-ghost,#trCtaBtn';
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a,button');
    if (!a || a.closest('#noahIntro')) return;
    var href = a.getAttribute('href') || '';
    var p = { page: location.pathname, cta_location: where(a) };
    if (href.indexOf('tel:') === 0) ev('contact_call', p);
    else if (href.indexOf('pf.kakao.com') > -1) ev('contact_kakao', p);
    else if (href.indexOf('talk.naver.com') > -1) ev('contact_naver_talk', p);
    else if (href.indexOf('blog.naver.com') > -1) ev('click_blog', p);
    else if (/(^|\/)contact\.html/.test(href) || href === '#contact' || a.matches(CTA) ||
             (a.classList.contains('btn-primary') && a.getAttribute('type') !== 'submit')) {
      p.label = (a.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40);
      ev('cta_click', p);
    }
  }, true);
})();
