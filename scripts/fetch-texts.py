# Fetches the public-domain texts listed in content/works.json from Wikisource (robots.txt allows /wiki/ work pages;
# checked 2026-12-11) into data/texts/<id>.txt (git-ignored; never shipped). Pages split into subpages are followed.
# Usage: python -I scripts/fetch-texts.py <repo>
import html, json, re, sys, time, urllib.request
root = sys.argv[1]
works = json.load(open(f'{root}/content/works.json', encoding='utf8'))
UA = {'User-Agent': 'hyborian-atlas text fetch (research; contact via repository)'}
def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r: return r.read().decode('utf8')
from html.parser import HTMLParser
class Text(HTMLParser):
    SKIP = ('script', 'style')
    def __init__(self):
        super().__init__(); self.out = []; self.skip = 0; self.stack = []
    def handle_starttag(self, tag, attrs):
        cls = dict(attrs).get('class') or ''
        hidden = tag in self.SKIP or any(c in cls for c in ('pagenum', 'licenseContainer', 'ws-noexport', 'wst-header', 'mw-editsection', 'reference'))
        if tag in ('br',): self.out.append('\n'); return
        if tag in ('img', 'meta', 'link', 'hr', 'input', 'wbr'): return
        self.stack.append(hidden); self.skip += hidden
        if tag in ('p', 'div', 'h1', 'h2', 'h3', 'h4', 'li', 'tr'): self.out.append('\n')
    def handle_endtag(self, tag):
        if tag in ('br', 'img', 'meta', 'link', 'hr', 'input', 'wbr') or not self.stack: return
        self.skip -= self.stack.pop()
        if tag in ('p', 'div', 'h1', 'h2', 'h3', 'h4', 'li'): self.out.append('\n')
    def handle_data(self, data):
        if not self.skip: self.out.append(data)
def text_of(page):
    m = re.search(r'<div class="mw-content-ltr mw-parser-output"[^>]*>(.*?)<div class="printfooter"', page, re.S)
    p = Text(); p.feed(m.group(1) if m else page)
    t = ''.join(p.out).replace('\u200b', '')
    t = re.sub(r'[ \t]+\n', '\n', t)
    return re.sub(r'\n{3,}', '\n\n', t).strip()
only = sys.argv[2:]
for w in works:
    if only and w['id'] not in only: continue
    url = w.get('fetch', w['text'])
    page = get(url); time.sleep(1)
    parts = [text_of(page)] if not w.get('fetch') else []
    title = url.rsplit('/wiki/', 1)[1]
    subs = []
    for s in re.findall(r'href="(?:https://en\.wikisource\.org/wiki/|/wiki/|\./)(' + re.escape(title) + r'/[^"#?]+)"', page):
        if s not in subs: subs.append(s)
    for s in subs:
        parts.append(text_of(get('https://en.wikisource.org/wiki/' + s))); time.sleep(1)
    t = '\n\n'.join(parts)
    t = re.sub(r'This work is in the public domain in the United States because.*?(?=\n\n\S|\Z)', '', t, flags=re.S)
    if w['id'] == 'hyborian-age':
        # Only part one (first published 1936) is used; the rest first appeared in 1938 (docs/licensing.md).
        end = t.index("This was the world of Conan's time.")
        t = t[:end + len("This was the world of Conan's time.")]
    open(f"{root}/data/texts/{w['id']}.txt", 'w', encoding='utf8').write(t)
    print(w['id'], len(subs), 'subpages', len(t.split()), 'words')
