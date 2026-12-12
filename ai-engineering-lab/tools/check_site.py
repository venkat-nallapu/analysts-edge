#!/usr/bin/env python3
"""Check the built site (PLAN.md section 12.2). Exits 1 and lists the problems.

    python3 tools/check_site.py [site-dir]
"""
import json
import posixpath
import re
import sys
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LIMIT = 150 * 1024
BOOK_LINK = "../index.html"  # the one link that leaves the lab
REMOTE = re.compile(r"^(https?:)?//", re.I)


class Scan(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.ids, self.links, self.sims, self.levels, self.problems = [], [], [], [], []
        self.scripts = []  # inline script text
        self._button = None
        self._script = False

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if a.get("id"):
            self.ids.append(a["id"])
        if a.get("data-sim"):
            self.sims.append(a["data-sim"])
        if tag == "a" and a.get("href") is not None:
            self.links.append(("a", a["href"]))
        elif tag == "link" and a.get("href"):
            self.links.append(("asset", a["href"]))
        elif tag == "script":
            if a.get("src"):
                self.links.append(("asset", a["src"]))
            else:
                self._script = True
        elif tag == "img":
            if "alt" not in a:
                self.problems.append(f"image without alt: {a.get('src')}")
            self.links.append(("asset", a.get("src") or ""))
        elif tag == "button":
            self._button = [a.get("aria-label") or ""]
        elif re.fullmatch(r"h[1-6]", tag):
            self.levels.append(int(tag[1]))

    def handle_endtag(self, tag):
        if tag == "button" and self._button is not None:
            if not "".join(self._button).strip():
                self.problems.append("button without text or aria-label")
            self._button = None
        elif tag == "script":
            self._script = False

    def handle_data(self, data):
        if self._button is not None:
            self._button.append(data)
        if self._script:
            self.scripts.append(data)


def expected_pages(drafts):
    for module in json.loads((ROOT / "pages.json").read_text())["modules"]:
        for p in module["pages"]:
            if drafts or p["status"] == "ready" or p["slug"] == "index":
                yield p["slug"]


def imports(site, start):
    """The JS files a module pulls in, itself included."""
    seen, todo = set(), [start]
    while todo:
        name = todo.pop()
        if name in seen or not (site / name).is_file():
            continue
        seen.add(name)
        for target in re.findall(r"""(?:\bfrom|^\s*import)\s*["'](\.{1,2}/[^"']+)["']""",
                                 (site / name).read_text(), re.M):
            todo.append(posixpath.normpath(posixpath.join(posixpath.dirname(name), target)))
    return seen


def page_weight(site, sims):
    files = imports(site, "js/app.js")
    if files and (site / "data/search.json").is_file():
        files.add("data/search.json")
    for sim in sims:
        files |= imports(site, f"js/sims/{sim}.js")
        source = site / f"js/sims/{sim}.js"
        if source.is_file():
            listed = re.search(r"\bdata:\s*\[([^\]]*)\]", source.read_text())
            if listed:
                files |= {f"data/{d}" for d in re.findall(r"""["']([^"']+\.json)["']""", listed.group(1))}
    return sum((site / f).stat().st_size for f in files if (site / f).is_file())


def storage_problems(name, code, allowed):
    """Only store.js and the look script touch localStorage, and only with "ael." keys."""
    out = []
    if not allowed and re.search(r"\blocalStorage\b", code):
        out.append(f"{name}: uses localStorage directly; go through lib/store.js")
    for quote, key in re.findall(r"""\b(?:getItem|setItem|removeItem)\(\s*(["'`])(.*?)\1""", code):
        if not key.startswith("ael."):
            out.append(f"{name}: localStorage key {key!r} does not start with 'ael.'")
    return out


def check(site):
    problems = []
    if not (site / "manifest.json").is_file():
        return [f"{site} is not built (no manifest.json); run build.py first"]
    drafts = json.loads((site / "manifest.json").read_text())["drafts"]
    for slug in expected_pages(drafts):
        if not (site / f"{slug}.html").is_file():
            problems.append(f"missing page {slug}.html (listed in pages.json)")

    pages = {}
    for path in sorted(site.glob("*.html")):
        scan = Scan()
        scan.feed(path.read_text())
        pages[path.name] = scan

    for name, scan in pages.items():
        problems += [f"{name}: {p}" for p in scan.problems]
        for dup in sorted({i for i in scan.ids if scan.ids.count(i) > 1}):
            problems.append(f"{name}: duplicate id {dup!r}")
        if scan.levels.count(1) != 1:
            problems.append(f"{name}: {scan.levels.count(1)} h1 headings (want 1)")
        previous = 0
        for level in scan.levels:
            if level > previous + 1:
                problems.append(f"{name}: heading level jumps from h{previous} to h{level}")
            previous = level
        for sim in scan.sims:
            if not (site / f"js/sims/{sim}.js").is_file():
                problems.append(f"{name}: data-sim {sim!r} has no js/sims/{sim}.js")
        for kind, url in scan.links:
            if kind == "asset":
                if REMOTE.match(url):
                    problems.append(f"{name}: loads a remote file: {url}")
                elif not (site / url).is_file():
                    problems.append(f"{name}: missing file {url}")
                continue
            if url == BOOK_LINK or re.match(r"^(https?:|mailto:)", url):
                continue
            target, _, fragment = url.partition("#")
            target = target or name
            if target not in pages:
                if not (site / target).is_file():
                    problems.append(f"{name}: broken link {url}")
                continue
            if not fragment:
                continue
            anchor, _, query = fragment.partition("?")
            if anchor in pages[target].ids and not query:
                continue
            if anchor not in pages[target].sims:
                problems.append(f"{name}: broken anchor {url}")
        for code in scan.scripts:
            problems += storage_problems(name, code, allowed=True)
        weight = page_weight(site, scan.sims)
        if weight > LIMIT:
            problems.append(f"{name}: JS + JSON is {weight // 1024} KB (limit {LIMIT // 1024} KB)")

    for path in sorted(site.rglob("*.js")):
        name = path.relative_to(site).as_posix()
        code = path.read_text()
        problems += storage_problems(name, code, allowed=name == "js/lib/store.js")
        if re.search(r"""(\bfrom|\bimport\s*\(?)\s*["'`](https?:)?//""", code):
            problems.append(f"{name}: imports a remote script")
    for path in sorted(site.rglob("*.css")):
        if re.search(r"""(@import\s+|url\(\s*)["']?(https?:)?//""", path.read_text()):
            problems.append(f"{path.name}: loads a remote file")
    return problems


def main(argv):
    site = Path(argv[0]) if argv else ROOT / "site"
    problems = check(site)
    for p in problems:
        print(p)
    if problems:
        sys.exit(f"{len(problems)} problem(s)")
    print(f"Site check passed ({len(list(site.glob('*.html')))} pages)")


if __name__ == "__main__":
    main(sys.argv[1:])
