export const labels = {
  naver_ad: '네이버 광고', other_ad: '기타 광고', naver_search: '네이버 검색',
  other_search: '기타 검색', social: '소셜·커뮤니티', ai: 'AI 서비스',
  referral: '기타 외부 사이트', direct: '직접·출처 없음', unknown: '확인 불가', internal: '사이트 내부'
};
const empty = () => ({view:0, entry:0, lead:0, purchase:0});
const number = n => Number(n).toLocaleString('ko-KR');
const rate = (n,d) => d ? (100 * n / d).toLocaleString('ko-KR',{maximumFractionDigits:1}) + '%' : '—';

export function dashboard(range, stats) {
  const total = empty(), days = new Map(), sources = new Map();
  for (const {day, source, event, total:count} of stats.rows) {
    if (!days.has(day)) days.set(day, empty());
    if (!sources.has(source)) sources.set(source, empty());
    for (const line of [total, days.get(day), sources.get(source)]) {
      line[event] += count;
      if (event === 'view' && source !== 'internal') line.entry += count;
    }
  }
  const dates = [];
  for (let d = Date.parse(range.to); d >= Date.parse(range.from); d -= 86400000) dates.push(new Date(d).toISOString().slice(0,10));
  const covered = d => Boolean(stats.first && d >= stats.first);
  const hasPeriod = covered(range.to);
  function cells(row, columns) { return columns.map(k => '<td>'+number(row[k])+'</td>').join(''); }
  function card(label, value, detail) { return '<div class="card"><p>'+label+'</p><b>'+value+'</b><small>'+detail+'</small></div>'; }
  const bySource = [...sources.entries()].filter(([s]) => s !== 'internal')
    .sort((a,b) => b[1].entry-a[1].entry || b[1].lead-a[1].lead || b[1].purchase-a[1].purchase)
    .map(([s,counts]) => '<tr><th scope="row">'+labels[s]+'</th>'+cells(counts,['entry','lead','purchase'])+'</tr>').join('');
  const daily = dates.map(d => {
    const c = days.get(d) || empty();
    return '<tr><th scope="row">'+d+'</th>'+(covered(d) ? cells(c,['view','entry','lead','purchase']) : '<td colspan="4">집계 시작 전</td>')+'</tr>';
  }).join('');
  const cards = [
    card('페이지 조회',hasPeriod?number(total.view):'—','측정 스크립트가 실행된 횟수'),
    card('유입 페이지 조회',hasPeriod?number(total.entry):'—','직접 방문 및 외부에서 들어온 조회'),
    card('접수 완료',hasPeriod?number(total.lead):'—','서버가 확인한 상담·주문 신청'),
    card('결제 완료',hasPeriod?number(total.purchase):'—','서버가 승인 금액을 확인한 주문')
  ].join('');
  const rangeLink = n => {
    const from = new Date(Date.parse(range.today) - (n-1)*86400000).toISOString().slice(0,10);
    return '<a href="?from='+from+'&amp;to='+range.today+'">'+(n===1?'오늘':'최근 '+n+'일')+'</a>';
  };
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>유입·전환 통계 | 노아그룹 관리자</title>
  <style>
  *{box-sizing:border-box}body{margin:0;background:#f5f6f8;color:#17202b;font:16px/1.6 system-ui,-apple-system,"Malgun Gothic",sans-serif;font-variant-numeric:tabular-nums;word-break:keep-all}
  header{background:#18222b;color:white}header div,main{max-width:1050px;margin:auto;padding:18px 24px}header div{display:flex;justify-content:space-between;align-items:center;gap:12px}header a{color:#f4e2bd}main{padding-top:24px;padding-bottom:56px}
  h1{margin:0;font-size:clamp(26px,4vw,40px);letter-spacing:-.05em}h2{font-size:21px;letter-spacing:-.035em;margin:25px 0 8px}p{margin:4px 0;color:#465464}small{color:#4f5c66}
  form,.cards,.ranges{display:flex;gap:10px;flex-wrap:wrap}form{margin:20px 0 8px;align-items:flex-end}label{display:grid;gap:2px;font-size:14px;font-weight:650}input,button,.ranges a{font:inherit;border:1px solid #a9b1ba;border-radius:7px;background:white;padding:7px 10px;color:inherit}button{background:#203c43;color:white;cursor:pointer}.ranges a{font-size:13px;padding:3px 10px;text-decoration:none}
  .cards{margin-top:20px}.card{background:white;border:1px solid #dbe0e4;border-radius:12px;flex:1 1 165px;padding:16px}.card p{font-weight:650}.card b{display:block;font-size:31px;line-height:1.35;color:#154c47}.card small{font-size:12px}
  .table{overflow-x:auto;background:white;border:1px solid #dbe0e4;border-radius:10px}table{width:100%;border-collapse:collapse;text-align:right}th,td{padding:9px 12px;border-bottom:1px solid #e4e7eb;white-space:nowrap}thead th{background:#eaf0ef;color:#344b4b;font-size:14px}th:first-child{text-align:left}tbody th{font-weight:550}.note{font-size:14px}.summary{margin:12px 0 0}
  @media(max-width:580px){header div,main{padding-left:14px;padding-right:14px}.cards{display:grid;grid-template-columns:1fr 1fr}.card{padding:10px}.table{font-size:14px}th,td{padding:8px}.card small{font-size:11px}}
  </style></head><body><header><div><strong>노아그룹 관리자</strong><a href="/admin/traffic/google">구글 색인</a><a href="/admin/">칼럼 관리</a></div></header>
  <main><h1>유입·전환 통계</h1><p>noahgroup.co.kr · 한국 시간 기준</p>
  <form method="get"><label>시작일<input type="date" name="from" required value="${range.from}" max="${range.today}"></label><label>종료일<input type="date" name="to" required value="${range.to}" max="${range.today}"></label><button>기간 적용</button></form>
  <nav class="ranges" aria-label="기간 바로가기">${[1,7,30].map(rangeLink).join('')}</nav><section class="cards" aria-label="선택 기간 합계">${cards}</section>
  <p class="summary">유입 조회 100회당 접수 <b>${rate(total.lead,total.entry)}</b> · 결제 <b>${rate(total.purchase,total.entry)}</b></p>
  <h2>어디에서 들어왔나</h2><div class="table"><table><thead><tr><th scope="col">유입 경로</th><th scope="col">유입 조회</th><th scope="col">접수</th><th scope="col">결제</th></tr></thead><tbody>${bySource || '<tr><td colspan="4">선택한 기간에 수집된 유입·전환 기록이 없습니다.</td></tr>'}</tbody></table></div>
  <p class="note">접수·결제는 신청 화면에서 확인 가능한 최근 유입 경로에 배정합니다. 결제 대행사에서 돌아온 경우 신청 전 경로를 우선합니다.</p>
  <h2>일별 추이</h2><div class="table"><table><thead><tr><th scope="col">날짜</th><th scope="col">조회</th><th scope="col">유입 조회</th><th scope="col">접수</th><th scope="col">결제</th></tr></thead><tbody>${daily}</tbody></table></div>
  <h2>집계 기준</h2><p class="note">${stats.first ? '첫 수집일은 '+stats.first+'입니다. 첫날과 오늘은 하루 일부만 반영할 수 있습니다.' : '첫 이벤트가 도착하면 수집 시작일을 표시합니다.'} 새로고침도 조회에 포함합니다. 한 사람이 여러 번 방문하거나 접수할 수 있어 이 비율은 사용자 전환율과 다를 수 있습니다. 전화·메신저 클릭과 결제 후 작업 요청서는 접수에서 제외합니다. 브라우저 차단·추적 거부 및 확인 화면을 열지 않은 접수·결제는 누락될 수 있습니다. 광고 매체의 기여 기간과 집계 기준은 별도입니다.</p>
  </main></body></html>`;
}
