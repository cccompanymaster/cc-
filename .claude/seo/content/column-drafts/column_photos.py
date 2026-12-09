"""Choose an editorial photograph for a column and render responsive markup."""
import html
import json
import re
from pathlib import Path

catalog = json.loads(Path(__file__).with_name("column-photos.json").read_text(encoding="utf-8"))
rules = [(re.compile(pattern), subject) for subject, pattern in catalog["rules"]]


def photo_id(slug):
    if slug in catalog["overrides"]:
        return catalog["overrides"][slug]
    return next((subject for pattern, subject in rules if pattern.search(slug)), catalog["default"])


def photo_url(slug, width=1200):
    return f"/assets/column-photos/{photo_id(slug)}-{width}.webp"


def thumbnail(slug):
    return (f'<img class="column-photo-thumb" src="{photo_url(slug, 480)}" width="480" height="270" '
            'loading="lazy" decoding="async" alt="">')


def figure(slug):
    small, large = photo_url(slug, 480), photo_url(slug)
    alt = html.escape(catalog["alt"][photo_id(slug)], quote=True)
    return (f'<figure class="column-photo"><img src="{large}" srcset="{small} 480w, {large} 1200w" '
            f'sizes="(max-width: 760px) 92vw, 760px" width="1200" height="675" alt="{alt}" decoding="async">'
            '<figcaption>AI로 제작한 설명용 이미지</figcaption></figure>')

def illustrate_article(markup, slug):
    if '<figure class="column-photo">' in markup:
        return markup
    lead = re.compile(r'<p class="lead">.*?</p>', re.S)
    markup, count = lead.subn(lambda m: m.group() + "\n" + figure(slug), markup, count=1)
    if count != 1:
        raise ValueError(f"Missing column lead for {slug}")
    url = "https://noahgroup.co.kr" + photo_url(slug)
    markup = re.sub(r'(<meta property="og:image" content=")[^"]+', lambda m: m[1] + url, markup)
    def update_article(match):
        data = json.loads(match[1])
        if data.get("@type") not in ("Article", "BlogPosting", "NewsArticle"):
            return match[0]
        data["image"] = url
        return '<script type="application/ld+json">' + json.dumps(data, ensure_ascii=False).replace("<", r"\u003c") + '</script>'
    markup = re.sub(r'<script type="application/ld\+json">(.*?)</script>', update_article, markup, flags=re.S)
    return markup.replace("</head>", '<link rel="stylesheet" href="/assets/column-photos/columns.css">\n</head>', 1)
