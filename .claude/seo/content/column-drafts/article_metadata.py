"""본문의 요약과 실제 참고 링크만 Article에 옮긴다. 독립 실행 시 기존 세 자료실도 동기화한다."""
import html
import json
from pathlib import Path
import re
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[4]
FIELDS = {
    'column': (r'<p class="lead">(.*?)</p>', r'<p class="src">(.*?)</p>'),
    'guide': (r'<div class="sum3">.*?<ul>(.*?)</ul>', r'<p class="src">(.*?)</p>'),
    'articles': (r'<div class="article-answer">.*?<p>(.*?)</p>',
                 r'<section class="article-refs"[^>]*>(.*?)</section>'),
}


def plain(fragment):
    text = re.sub(r'<[^>]+>', '', fragment.replace('</li>', ' '))
    return ' '.join(html.unescape(text).split())


def enrich(page, section='column'):
    lead, refs = (re.search(p, page, re.S) for p in FIELDS[section])
    if not lead or not refs:
        return page
    abstract = plain(lead[1])
    lang = re.search(r'<html[^>]* lang="([^"]+)"', page)
    sources = {}
    for url, name in re.findall(r'<a [^>]*href="([^"]+)"[^>]*>(.*?)</a>', refs[1], re.S):
        url, name = html.unescape(url).strip(), plain(name)
        parts = urlsplit(url)
        if parts.scheme in ('https', 'http') and parts.hostname and name and not parts.username:
            sources[url] = {'@type': 'CreativeWork', 'name': name, 'url': url}

    def patch(match):
        data = json.loads(match[1])
        found = False
        for obj in data.get('@graph', [data]):
            if obj.get('@type') != 'Article':
                continue
            found = True
            obj['abstract'] = abstract
            if lang:
                obj['inLanguage'] = lang[1]
            obj.setdefault('description', abstract)
            if sources:
                obj['citation'] = list(sources.values())
            else:
                obj.pop('citation', None)
        if not found:
            return match[0]
        encoded = json.dumps(data, ensure_ascii=False).replace('<', r'\u003c')
        return match[0].replace(match[1], encoded)

    return re.sub(r'<script type="application/ld\+json">(.*?)</script>', patch, page, flags=re.S)


if __name__ == '__main__':
    for folder in FIELDS:
        changed = 0
        for file in sorted((ROOT / folder).glob('*.html')):
            if file.name.startswith('index'):
                continue
            data = file.read_text(encoding='utf8')
            updated = enrich(data, folder)
            if data != updated:
                file.write_bytes(updated.encode('utf8'))
                changed += 1
        print(folder, changed)
