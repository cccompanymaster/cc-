# 관리 화면(admin/) 데이터 생성 — queue.json·schedule.json·원고 JSON(specs/·rewrite/) → admin/data/
# 사용: python3 build_admin.py   (publish_day.py가 발행 끝에 자동으로 실행한다)
# 만드는 파일: admin/data/columns.json(일정·대기·보류·제안·원고 목록), admin/data/m/<slug>.json(원고 한 편씩)
import json, os, glob, re, html, datetime

D = os.path.dirname(os.path.abspath(__file__)) + '/'
ROOT = D.split('/.claude/')[0] + '/'
OUT = ROOT + 'admin/data/'
SITE = 'https://noahgroup.co.kr/'
CAT = {'ad': '광고 플랫폼', 'expo': '상위노출', 'blog': '블로그 운영', 'industry': '업종별 마케팅', 'pro': '전문직 마케팅',
       'medical': '병원·의료', 'job': '블로그 부업', 'viral': '바이럴·에이전시', 'exp': '체험단'}
WD = '월화수목금토일'
KST = datetime.timezone(datetime.timedelta(hours=9))
now = datetime.datetime.now(KST)
today = now.date()


def load(p):
    return json.load(open(p, encoding='utf-8'))


def text_len(sections):
    return len(' '.join(html.unescape(re.sub(r'<[^>]+>', '', s.get('html', ''))) for s in sections))


def page_title(slug):
    p = ROOT + f'column/{slug}.html'
    if not os.path.exists(p):
        return None
    m = re.search(r'<title>(.*?)</title>', open(p, encoding='utf-8').read(), re.S)
    return html.unescape(m.group(1)).split(' | ')[0].strip() if m else None


q = load(D + 'queue.json')
sch = load(D + 'schedule.json')
pub_new, pub_rw = sch.get('published', {}), sch.get('rewritten', {})

# ── 원고 ────────────────────────────────────────────────────────────────
os.makedirs(OUT + 'm', exist_ok=True)
for old in glob.glob(OUT + 'm/*.json'):   # 지운 원고의 파일이 남지 않게
    os.remove(old)
manuscripts, seen = [], set()
for kind, folder in (('new', 'specs'), ('rewrite', 'rewrite')):
    for p in sorted(glob.glob(D + folder + '/*.json')):
        slug = os.path.basename(p)[:-5]
        if slug in seen:
            continue
        seen.add(slug)
        j = load(p)
        live = os.path.exists(ROOT + f'column/{slug}.html')
        date = pub_new.get(slug) if kind == 'new' else pub_rw.get(slug)
        status = 'published' if live and (date or kind == 'rewrite') else 'draft'
        body = text_len(j.get('sections', []))
        doc = dict(j)
        doc.update({'_kind': kind, '_date': date, '_status': status, '_body': body,
                    '_url': SITE + f'column/{slug}.html' if status == 'published' else None})
        json.dump(doc, open(OUT + f'm/{slug}.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
        manuscripts.append({'slug': slug, 'title': j.get('title', slug), 'cat': CAT.get(j.get('cat'), j.get('cat', '')),
                            'kind': kind, 'date': date, 'status': status, 'body': body,
                            'faq': len(j.get('faq', [])), 'sources': len(j.get('sources', [])),
                            'notes': bool(j.get('notes'))})
manuscripts.sort(key=lambda m: (m['date'] or '0000', m['slug']), reverse=True)
has_ms = {m['slug']: m['status'] for m in manuscripts}


def topic(it, status, date=None):
    slug = it['slug']
    return {'slug': slug, 'keyword': it.get('keyword', slug), 'h1': f"{it.get('h1_main', '')} {it.get('h1_sub', '')}".strip(),
            'title': page_title(slug) if status == 'published' else None,
            'cat': CAT.get(it.get('cat'), it.get('cat', '')), 'angle': it.get('angle', ''), 'verify': it.get('verify', ''),
            'status': status, 'date': date, 'manuscript': slug in has_ms,
            'url': SITE + f'column/{slug}.html' if status == 'published' else None}


# ── 발행 일정 (지난 발행 + 앞으로의 예정) ────────────────────────────────
done = {}
for it in q['items']:
    m = re.match(r'발행 (\d{4}-\d{2}-\d{2})', it.get('status', ''))
    if m:
        done.setdefault(m.group(1), []).append(topic(it, 'published', m.group(1)))
waiting = [it for it in q['items'] if it.get('status') == '대기']
done_today = len(done.get(today.isoformat(), []))
day = today if done_today < 3 else today + datetime.timedelta(days=1)
cap = 3 - done_today if day == today else 3
planned, i = {}, 0
while i < len(waiting):   # 위에서부터 하루 3개씩 (보류가 생기면 다음 주제가 당겨진다)
    planned[day.isoformat()] = [topic(it, 'planned', day.isoformat()) for it in waiting[i:i + cap]]
    i += cap
    day += datetime.timedelta(days=1)
    cap = 3
first = today.replace(day=1)
last = max([datetime.date.fromisoformat(k) for k in planned] or [today])
days, d = [], min(first, min([datetime.date.fromisoformat(k) for k in done] or [first]))
d = max(d, first - datetime.timedelta(days=0))   # 이번 달 1일부터 보여 준다
while d <= last:
    k = d.isoformat()
    items = done.get(k, []) + planned.get(k, [])
    if items:
        days.append({'date': k, 'weekday': WD[d.weekday()], 'today': d == today, 'items': items})
    d += datetime.timedelta(days=1)

held = [{'slug': it['slug'], 'keyword': it.get('keyword', it['slug']), 'reason': it['status'][3:].strip() if it['status'].startswith('보류:') else it['status'],
         'cat': CAT.get(it.get('cat'), it.get('cat', ''))} for it in q['items'] if it.get('status', '').startswith('보류')]
proposed = [topic(it, 'proposed') for it in q['items'] if it.get('status') == '제안']

month_end = (first.replace(day=28) + datetime.timedelta(days=4)).replace(day=1) - datetime.timedelta(days=1)
left_this_month = sum(len(v) for k, v in planned.items() if k <= month_end.isoformat())
data = {
    'asOf': now.strftime('%Y-%m-%d %H:%M'), 'today': today.isoformat(), 'month': today.strftime('%Y-%m'),
    'stats': {'published': sum(1 for m in manuscripts if m['status'] == 'published'), 'drafts': sum(1 for m in manuscripts if m['status'] == 'draft'),
              'waiting': len(waiting), 'held': len(held), 'proposed': len(proposed), 'leftThisMonth': left_this_month,
              'lastPlanned': last.isoformat() if planned else None},
    'days': days, 'held': held, 'proposed': proposed, 'manuscripts': manuscripts,
}
os.makedirs(OUT, exist_ok=True)
json.dump(data, open(OUT + 'columns.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(f"관리 화면 데이터: 원고 {len(manuscripts)}편 · 대기 {len(waiting)}개(마지막 예정 {data['stats']['lastPlanned']}) · 보류 {len(held)} · 제안 {len(proposed)}")
