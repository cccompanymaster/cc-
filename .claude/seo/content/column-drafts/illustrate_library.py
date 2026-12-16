"""Apply responsive editorial photos to the static guide and article library.

Run from any directory after adding a guide or article and regenerating its index.
Keep the dedicated social cards for articles. Never change redirects or post copy.
"""
import html
import json
import re
from pathlib import Path

from column_photos import catalog, photo_id

ROOT = Path(__file__).resolve().parents[4]
PHOTO_DIR = ROOT / "assets/column-photos"
STYLE = '<link rel="stylesheet" href="/assets/column-photos/library.css">'
CHOICES = json.loads(Path(__file__).with_name("library-photos.json").read_text("utf-8"))
LABELS = {
    "ko": "AI로 제작한 설명용 이미지",
    "en": "AI-generated illustration",
    "zh-CN": "AI 生成的示意图",
}


def subject(slug):
    key = CHOICES["posts"].get(slug, photo_id(slug))
    for size in (480, 1200):
        if not (PHOTO_DIR / f"{key}-{size}.webp").is_file():
            raise FileNotFoundError(f"{slug}: {key}-{size}.webp")
    return key


def url(key, width):
    return f"/assets/column-photos/{key}-{width}.webp"


def figure(key, lang):
    labels = catalog["alt"] | CHOICES["alt"]["ko"] if lang == "ko" else CHOICES["alt"][lang]
    alt = html.escape(labels[key], quote=True)
    full = url(key, 1200)
    return (f'<figure class="library-photo"><img src="{full}" srcset="{url(key, 480)} 480w, {full} 1200w" '
            f'sizes="(max-width: 800px) 92vw, 780px" width="1200" height="675" decoding="async" alt="{alt}">'
            f'<figcaption>{LABELS[lang]}</figcaption></figure>')


def insert_style(markup):
    if STYLE in markup:
        return markup
    if "</head>" not in markup:
        raise ValueError("Missing head")
    return markup.replace("</head>", STYLE + "\n</head>", 1)


def detail(markup, slug, guide):
    key = subject(slug)
    lang = re.search(r'<html lang="([^"]+)"', markup)[1]
    image = figure(key, lang)
    if '<figure class="library-photo">' in markup:
        markup = re.sub(r'<figure class="library-photo">.*?</figure>', image, markup, count=1, flags=re.S)
    else:
        pattern = r'<(div|p) class="lead">.*?</\1>'
        markup, count = re.subn(pattern, lambda m: m[0] + "\n" + image, markup, count=1, flags=re.S)
        if count != 1:
            raise ValueError(f"Missing lead in {slug}")

    full = "https://noahgroup.co.kr" + url(key, 1200)
    if guide:
        markup = re.sub(r'(<meta property="og:image" content=")[^"]+', lambda m: m[1] + full, markup)
        if 'name="twitter:image"' not in markup:
            markup = markup.replace('</head>', f'<meta name="twitter:image" content="{full}">\n</head>', 1)
        else:
            markup = re.sub(r'(<meta name="twitter:image" content=")[^"]+', lambda m: m[1] + full, markup)

    def structured(match):
        data = json.loads(match[1])
        for node in data.get("@graph", [data]):
            if node.get("@type") in ("Article", "BlogPosting", "TechArticle"):
                if node.get("image") == full:
                    return match[0]
                if isinstance(node.get("image"), str) and match[1].count('"image"') == 1:
                    return match[0].replace(json.dumps(node["image"]), json.dumps(full), 1)
                node["image"] = full
                blob = json.dumps(data, ensure_ascii=False).replace("<", r"\u003c")
                return '<script type="application/ld+json">' + blob + '</script>'
        return match[0]

    markup = re.sub(r'<script type="application/ld\+json">(.*?)</script>', structured, markup, flags=re.S)
    return insert_style(markup)


def listing(markup, guide):
    count = 0
    def card(match):
        nonlocal count
        start, body = match.groups()
        slug = Path(re.search('href="([^"]+)"', start)[1]).stem
        key = subject(slug)
        count += 1
        loading = "eager" if guide and count == 1 else "lazy"
        thumb = (f'<img class="library-thumb" src="{url(key, 480)}" width="480" height="270" '
                 f'loading="{loading}" decoding="async" alt="">')
        if guide:
            body = thumb + re.sub(r'^<img class="library-thumb"[^>]*>', '', body)
        else:
            # Preserve category text and the existing link / filter attributes.
            pattern = r'(<div class="ac-thumb">)\s*(<span class="ac-tag">.*?</span>).*?</div>'
            body, changed = re.subn(pattern, lambda m: m[1] + m[2] + thumb + '</div>', body, count=1, flags=re.S)
            if not changed:
                raise ValueError(f"Missing thumbnail slot in {slug}")
        return start + body + "</a>"

    markup = re.sub(r'(<a [^>]*class="(?:article-card|card)"[^>]*>)(.*?)</a>', card, markup, flags=re.S)
    def magazine(match):
        start, href, kind, body = match.groups()
        key = subject(Path(href).stem)
        body = re.sub(r'<img class="library-pick"[^>]+>', '', body)
        full = kind == "feature"
        size = 1200 if full else 480
        picture = (f'<img class="library-pick" src="{url(key, size)}" width="{size}" '
                   f'height="{size * 9 // 16}" decoding="async" alt="">')
        return start + picture + body + '</a>'

    if not guide:
        markup = re.sub(r'(<a href="([^"]+)" class="mag-(feature|side-card)">)(.*?)</a>',
                        magazine, markup, flags=re.S)
    if count == 0:
        raise ValueError("No article cards found")
    return insert_style(markup)


def main():
    changes = {}
    for group in ("articles", "guide"):
        for path in sorted((ROOT / group).glob("*.html")):
            markup = path.read_text("utf-8")
            if '<meta http-equiv="refresh"' in markup:
                continue
            guide = group == "guide"
            if path.stem in ("index", "index-en", "index-zh"):
                out = listing(markup, guide)
            else:
                out = detail(markup, path.stem, guide)
            if out != markup:
                changes[path] = out
    for path, markup in changes.items():
        path.write_bytes(markup.encode("utf-8"))
    print(f"Updated {len(changes)} pages")


if __name__ == "__main__":
    main()
