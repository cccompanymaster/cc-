import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';

const read = file => readFileSync(file, 'utf8');
function browser(choice) {
  const scripts = [], posts = [], conversions = [];
  const context = {
    document: {readyState:'loading',referrer:'',addEventListener(){},createElement(){return {};},head:{appendChild(s){scripts.push(s);}}},
    location: new URL('https://noahgroup.co.kr/contact.html?n_keyword=example'),
    localStorage:{getItem(){return choice;}}, navigator:{}, URLSearchParams, URL,
    gtag(){}, fetch(url, options){ posts.push([url,options]); return Promise.resolve(); }
  };
  context.window = context; vm.runInNewContext(read('js/track.js'),context);
  function ready() {
    context.wcs = {inflow(){},trans(v){conversions.push(JSON.parse(JSON.stringify(v)));}}; context.wcs_do=()=>{};
    scripts.find(s=>s.src === 'https://wcs.naver.net/wcslog.js').onload();
  }
  return {context,scripts,posts,conversions,ready};
}

test('갤러리 하나만 사이트맵에 올리고 모든 데모는 noindex를 유지한다', () => {
  const gallery=read('templates/index.html');
  assert.match(gallery,/name="robots" content="index, follow"/);
  assert.match(gallery,/rel="canonical" href="https:\/\/noahgroup\.co\.kr\/templates\/"/);
  const templateUrls=[...read('sitemap-main.xml').matchAll(/<loc>([^<]*\/templates\/[^<]*)<\/loc>/g)].map(m=>m[1]);
  assert.deepEqual(templateUrls,['https://noahgroup.co.kr/templates/']);
  for (const f of readdirSync('templates',{recursive:true})) {
    if (f.endsWith('.html') && f!=='index.html') assert.match(read('templates/'+f),/name="robots" content="noindex/);
  }
});

test('선택 전과 거절 후에는 네이버에 연결하지 않는다',()=>{
  for (const choice of [null,'no']) {
    const b=browser(choice);
    b.context.gtag('event','generate_lead',{method:'inquiry_form'});
    assert.equal(b.scripts.length,0);
    assert.deepEqual(b.posts.map(x=>x[1].body),['view|naver_ad','lead|naver_ad']);
    assert(b.posts.every(x=>x[0]==='/events/site' && x[1].credentials==='omit' && x[1].referrerPolicy==='no-referrer'));
  }
});

test('네이버 SDK 로딩 전에 접수된 이벤트를 보관하며 클릭과 결제 미확인 건을 제외한다',()=>{
  const b=browser('yes');
  b.context.gtag('event','generate_lead',{method:'click'});
  b.context.gtag('event','contact_call',{});
  b.context.gtag('event','contact_kakao',{});
  b.context.gtag('event','contact_naver_talk',{});
  b.context.gtag('event','generate_lead',{method:'inquiry_form'});
  b.context.gtag('event','purchase',{value:11000});
  b.ready();
  assert.deepEqual(b.conversions,[{type:'lead'}]);
  const oid='NOAH-20261210160000-1a2b3c4d';
  b.context.gtag('event','purchase',{transaction_id:oid,value:163900});
  assert.deepEqual(b.conversions[1],{type:'purchase',value:'163900',id:oid});
  assert.equal(b.context.wcs_add.wa,'s_1343463083f7');
});
