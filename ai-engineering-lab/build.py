#!/usr/bin/env python3
"""Build the AI Engineering Lab. No dependencies.

    python3 build.py            ready pages only  ->  site/
    python3 build.py --drafts   every page, drafts marked with a badge

Pages live in content/<slug>.md and are listed in pages.json. On top of the
Markdown the book supports (headings, lists, tables, fenced code, blockquotes,
quizzes, raw HTML) there are these directives, each closed by a line ":::":

    :::sim <id>                 a simulation from src/sims/<id>.js
    :::breaks <id>              where that simulation's "Break it" cards go
    :::interview <file> page=<slug>
    :::note real|tip|warn|interview
    :::exercise <id>            exercises/<id>.py
    :::glossary                 every term in data/glossary.json
    :::hub                      every question of the built pages (interview hub)
    :::flashcards               data/flashcards.json for built modules, plus the glossary
    :::dashboard                progress per module (home page)

[[term]] links to the glossary. The build fails on an unknown term.
"""
import ast
import html
import json
import re
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).parent
SITE = ROOT / "site"
NAME = "AI Engineering Lab"
NOTES = {"real": "How real is this?", "tip": "Tip", "warn": "Watch out", "interview": "Interviewers ask this"}


class BuildError(Exception):
    pass


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def slugify(text):
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")


def plain(markup):
    return html.unescape(re.sub(r"<[^>]+>", "", markup))


class Page:
    """What one page collects while it renders."""

    def __init__(self, slug, terms):
        self.slug, self.terms = slug, terms
        self.ids, self.sims, self.questions, self.headings = set(), [], [], []

    def unique(self, slug):
        new, n = slug, 2
        while new in self.ids:
            new, n = f"{slug}-{n}", n + 1
        self.ids.add(new)
        return new


# ---------- Markdown (renderer copied from the book, plus [[term]]) ----------

def inline(text, page):
    codes = []

    def stash(m):
        codes.append(f"<code>{html.escape(m.group(1))}</code>")
        return f"\x00{len(codes) - 1}\x00"

    def term(m):
        word = m.group(1)
        found = page.terms.get(html.unescape(word).lower())
        if not found:
            raise BuildError(f"{page.slug}: [[{word}]] is not in data/glossary.json")
        return f'<a class="term" href="glossary.html#{found}">{word}</a>'

    text = re.sub(r"`([^`]+)`", stash, text)
    text = html.escape(text, quote=False)
    text = re.sub(r"\[\[([^\]]+)\]\]", term, text)
    text = re.sub(r"\[([^\]]+)\]\(([^)\s]+)\)", r'<a href="\2">\1</a>', text)
    text = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", text)
    text = re.sub(r"(?<!\*)\*([^*\s][^*]*?)\*(?!\*)", r"<em>\1</em>", text)
    return re.sub(r"\x00(\d+)\x00", lambda m: codes[int(m.group(1))], text)


def quiz(lines, page):
    out, q, opts = ['<div class="quiz">'], None, []
    for line in lines:
        if line.startswith("Q: "):
            q, opts = line[3:], []
        elif line.startswith(("- ", "* ")):
            opts.append((line[2:], line[0] == "*"))
        elif line.startswith("A: "):
            buttons = "".join(
                f'<button data-ok="{int(ok)}">{inline(o, page)}</button>' for o, ok in opts
            )
            out.append(
                f'<div class="q"><p><strong>{inline(q, page)}</strong></p>{buttons}'
                f'<p class="why" hidden>{inline(line[3:], page)}</p></div>'
            )
    return "".join(out) + "<noscript><p>Scoring the quiz needs JavaScript.</p></noscript></div>"


def pre(code):
    return f"<pre><code>{html.escape(code)}</code></pre>"


# ---------- Directives ----------

def sim_title(sim_id):
    path = ROOT / "src" / "sims" / f"{sim_id}.js"
    if not path.exists():
        raise BuildError(f"no simulation src/sims/{sim_id}.js")
    m = re.search(r"""^\s*title:\s*(["'`])(.*?)\1,""", path.read_text(encoding="utf-8"), re.M)
    if not m:
        raise BuildError(f"src/sims/{sim_id}.js has no title")
    return m.group(2)


def code_tab(snippet):
    """One "Real code" tab. The engine clones it into the step's explanation card."""
    requires = f'<p class="meta">Requires: {html.escape(snippet["requires"])}</p>' if snippet.get("requires") else ""
    notes = f'<p>{html.escape(snippet["notes"])}</p>' if snippet.get("notes") else ""
    return (f'<p><strong>{html.escape(snippet["title"])}</strong></p>{requires}{pre(snippet["code"])}{notes}'
            '<p class="meta">Not run by this site. Library APIs change; check the docs.</p>')


def sim(sim_id, page):
    page.sims.append(sim_id)
    path = ROOT / "data" / "code" / f"{sim_id}.json"
    tabs = read_json(path) if path.exists() else {}
    templates = "".join(
        f'<template data-code="{html.escape(step)}">{code_tab(s)}</template>' for step, s in tabs.items()
    )
    return (f'<section class="sim" data-sim="{sim_id}" tabindex="-1" '
            f'aria-label="Simulation: {html.escape(sim_title(sim_id))}">'
            '<noscript>This simulation needs JavaScript. The text below explains every step.</noscript>'
            f'{templates}</section>')


def question(q, page):
    text = lambda s: inline(s, page)
    page.questions.append((q["id"], q["q"]))
    points = "".join(f"<li>{text(p)}</li>" for p in q["points"])
    follow = "".join(f"<dt>{text(f['q'])}</dt><dd>{text(f['a'])}</dd>" for f in q["followups"])
    link = ""
    if q.get("sim"):
        target = q["page"] if q["page"] == page.slug else f'{q["page"]}'
        link = f'<p><a href="{target}.html#{html.escape(q["sim"])}">See it in the simulation</a></p>'
    rate = "".join(f'<button data-rate="{key}" aria-pressed="false">{label}</button>'
                   for key, label in (("nailed", "Nailed it"), ("partly", "Partly"), ("missed", "Missed it")))
    return (f'<details class="qa" id="{page.unique(q["id"])}" data-level="{q["level"]}">'
            f'<summary>{text(q["q"])} <span>Show answer</span></summary>'
            f'<p class="short">{text(q["short"])}</p><h3>What they listen for</h3><ul>{points}</ul>'
            f'<h3>Likely follow-ups</h3><dl>{follow}</dl>'
            f'<p class="mistake"><strong>Weak answer:</strong> {text(q["mistake"])}</p>{link}'
            f'<div class="rate">How did you do? {rate}</div></details>')


def interview(args, page):
    name, wanted = args[0], dict(a.split("=", 1) for a in args[1:])["page"]
    path = ROOT / "data" / "interview" / f"{name}.json"
    if not path.exists():
        raise BuildError(f"{page.slug}: no {path.relative_to(ROOT)}")
    return "".join(question(q, page) for q in read_json(path) if q["page"] == wanted)


def note(kind, lines, page):
    body = render("\n".join(lines), page)
    label = f"<strong>{NOTES[kind]}</strong> "
    if body.startswith("<p>") and body.count("<p>") == 1 and body.endswith("</p>"):
        body = f"<p>{label}{body[3:]}"
    else:
        body = f"<p>{label}</p>{body}"
    return f'<aside class="note note-{kind}">{body}</aside>'


def parse_exercise(source):
    """Split an exercise file into its docstring sections, solution and tests."""
    doc = ast.get_docstring(ast.parse(source))
    head, solution_marker, rest = source.partition("# --- solution ---\n")
    solution, tests_marker, tests = rest.partition("# --- tests ---\n")
    if not (doc and solution_marker and tests_marker):
        raise BuildError("an exercise needs a docstring, '# --- solution ---' and '# --- tests ---'")
    title, _, body = doc.partition("\n")
    names = ["Task", "Signature", "Example", "Hints", "What interviewers check"]
    parts = re.split(rf"^({'|'.join(names)}):[ \t]*\n", body, flags=re.M)
    sections = {parts[i]: parts[i + 1].strip("\n") for i in range(1, len(parts), 2)}
    missing = [n for n in names if n not in sections]
    if missing:
        raise BuildError(f"exercise docstring is missing: {', '.join(missing)}")
    bullets = lambda s: [b.strip() for b in re.split(r"^- ", s, flags=re.M) if b.strip()]
    return {"title": title.strip(), "task": sections["Task"], "signature": sections["Signature"],
            "example": sections["Example"], "hints": bullets(sections["Hints"]),
            "checks": bullets(sections["What interviewers check"]),
            "solution": solution.strip("\n"), "tests": tests.strip("\n")}


def exercise(ex_id, page):
    path = ROOT / "exercises" / f"{ex_id}.py"
    if not path.exists():
        raise BuildError(f"{page.slug}: no exercises/{ex_id}.py")
    ex = parse_exercise(path.read_text(encoding="utf-8"))
    text = lambda s: inline(s, page)
    hints = "".join(f"<details><summary>Hint {n}</summary><p>{text(h)}</p></details>"
                    for n, h in enumerate(ex["hints"], 1))
    checks = "".join(f"<li>{text(c)}</li>" for c in ex["checks"])
    anchor = page.unique(f"ex-{slugify(ex_id)}")
    return (f'<section class="exercise" id="{anchor}"><h3>{text(ex["title"])}</h3>'
            f'<p>{text(" ".join(ex["task"].split()))}</p>'
            f'<p class="lbl">Signature</p>{pre(ex["signature"])}'
            f'<p class="lbl">Example</p>{pre(ex["example"])}{hints}'
            f'<details><summary>Reference solution</summary>{pre(ex["solution"])}</details>'
            f'<p class="lbl">What interviewers check</p><ul>{checks}</ul>'
            f'<p class="lbl">Run it yourself</p>{pre(f"python3 ai-engineering-lab/exercises/{ex_id}.py")}</section>')


def glossary(page):
    entries = sorted(read_json(ROOT / "data" / "glossary.json"), key=lambda e: e["term"].lower())
    by_id = {e["id"]: e for e in entries}
    out, letter = [], ""
    for e in entries:
        first = e["term"][0].upper()
        if first != letter:
            if letter:
                out.append("</dl>")
            letter = first
            out.append(f'<h2 id="{page.unique("letter-" + slugify(first))}">{html.escape(first)}</h2><dl class="glossary">')
        see = ", ".join(f'<a href="#{s}">{html.escape(by_id[s]["term"])}</a>' for s in e.get("seeAlso", []))
        see = f'<p class="meta">See also: {see}</p>' if see else ""
        out.append(f'<dt id="{page.unique(e["id"])}">{html.escape(e["term"])}</dt>'
                   f'<dd><p><strong>{html.escape(e["short"])}</strong></p><p>{html.escape(e["long"])}</p>{see}</dd>')
    return "".join(out) + "</dl>"


def hub(page, modules):
    """Every interview question whose page is in this build, grouped by module."""
    groups = []
    for m in modules:
        path = ROOT / "data" / "interview" / f"{m['id']}.json"
        if not path.exists():
            continue
        topics = {p["slug"]: p["nav"] for p in m["pages"]}
        questions = "".join(
            question(q, page).replace(
                "<details ", f'<details data-page="{q["page"]}" data-topic="{html.escape(topics[q["page"]])}" ', 1)
            for q in read_json(path) if q["page"] in topics)
        if questions:
            title = html.escape(m["title"])
            groups.append(f'<section data-module="{m["id"]}" data-title="{title}">'
                          f'<h3 id="{page.unique("questions-" + m["id"])}">{title}</h3>{questions}</section>')
    page.questions.clear()  # search already lists them on their own pages
    levels = "".join(
        f'<button type="button" data-level-filter="{v}" aria-pressed="{str(not v).lower()}">{label}</button>'
        for v, label in (("", "All"), ("basic", "Basic"), ("intermediate", "Intermediate"),
                         ("design", "Design"), ("debugging", "Debugging")))
    filters = (f'<div class="filters" role="group" aria-label="Filter questions" hidden><p>{levels}</p>'
               '<p><label><input type="checkbox" id="hub-due"> Due for review only</label></p>'
               '<p id="hub-count" class="meta" role="status"></p></div>')
    body = filters + "".join(groups) if groups else "<p>No questions are ready yet.</p>"
    return f'<div class="hub">{body}</div>'


def flashcards(page, modules):
    """The cards as a plain list; mock.js turns it into a deck."""
    cards = read_json(ROOT / "data" / "flashcards.json")
    decks = [(m["id"], m["title"], [(c["id"], c["front"], c["back"]) for c in cards if c["module"] == m["id"]])
             for m in modules]
    terms = sorted(read_json(ROOT / "data" / "glossary.json"), key=lambda e: e["term"].lower())
    decks.append(("glossary", "Glossary", [(f"g:{e['id']}", e["term"], e["short"]) for e in terms]))
    out = "".join(
        f'<section data-deck="{deck}" data-title="{html.escape(title)}">'
        f'<h2 id="{page.unique("deck-" + deck)}">{html.escape(title)}</h2><dl>'
        + "".join(f'<div data-card="{html.escape(i)}"><dt>{html.escape(front)}</dt><dd>{html.escape(back)}</dd></div>'
                  for i, front, back in entries)
        + "</dl></section>"
        for deck, title, entries in decks if entries)
    return f'<div id="flashdeck"><div class="cards">{out}</div></div>'


def directive(name, args, lines, page, extra):
    if name == "quiz":
        return quiz(lines, page)
    if name == "sim":
        return sim(args[0], page)
    if name == "breaks":
        return f'<div class="breaks" data-breaks="{args[0]}"></div>'
    if name == "interview":
        return interview(args, page)
    if name == "note" and args and args[0] in NOTES:
        return note(args[0], lines, page)
    if name == "exercise":
        return exercise(args[0], page)
    if name == "glossary":
        return glossary(page)
    if name == "dashboard":
        return extra["dashboard"]
    if name == "hub":
        return hub(page, extra["modules"])
    if name == "flashcards":
        return flashcards(page, extra["modules"])
    raise BuildError(f"{page.slug}: unknown directive :::{name} {' '.join(args)}")


def render(md, page, extra=None):
    lines, out, i = md.split("\n"), [], 0
    list_re = re.compile(r"^(\d+\.|-) ")
    while i < len(lines):
        line = lines[i]
        if not line.strip():
            i += 1
        elif line.startswith("```"):
            j = i + 1
            while not lines[j].startswith("```"):
                j += 1
            out.append(pre("\n".join(lines[i + 1:j])))
            i = j + 1
        elif m := re.match(r"^:::([a-z]+)(.*)$", line):
            try:
                j = lines.index(":::", i + 1)
            except ValueError:
                raise BuildError(f"{page.slug}: {line} is never closed with :::") from None
            out.append(directive(m.group(1), m.group(2).split(), lines[i + 1:j], page, extra or {}))
            i = j + 1
        elif line.startswith("<"):
            j = i
            while j < len(lines) and lines[j].strip():
                j += 1
            out.append("\n".join(lines[i:j]))
            i = j
        elif m := re.match(r"^(#{1,4}) (.*)", line):
            n, body = len(m.group(1)), inline(m.group(2), page)
            slug = page.unique(slugify(plain(body)) or "section")
            if n in (2, 3):
                page.headings.append((slug, plain(body)))
            out.append(f'<h{n} id="{slug}">{body}</h{n}>')
            i += 1
        elif line.startswith("|"):
            rows = []
            while i < len(lines) and lines[i].startswith("|"):
                rows.append([c.strip() for c in lines[i].strip("|").split("|")])
                i += 1
            head = "".join(f"<th>{inline(c, page)}</th>" for c in rows[0])
            body = "".join(
                "<tr>" + "".join(f"<td>{inline(c, page)}</td>" for c in r) + "</tr>"
                for r in rows[2:]
            )
            out.append(f'<div class="scroll"><table><tr>{head}</tr>{body}</table></div>')
        elif line.startswith(">"):
            quote = []
            while i < len(lines) and lines[i].startswith(">"):
                quote.append(lines[i][1:].strip())
                i += 1
            out.append(f"<blockquote>{inline(' '.join(quote), page)}</blockquote>")
        elif list_re.match(line):
            tag, items = ("ul" if line.startswith("-") else "ol"), []
            while i < len(lines) and list_re.match(lines[i]):
                items.append(f"<li>{inline(list_re.sub('', lines[i], count=1), page)}</li>")
                i += 1
            out.append(f"<{tag}>{''.join(items)}</{tag}>")
        else:
            para = []
            while i < len(lines) and lines[i].strip() and not re.match(r"^(```|#|\||>|<|:::|- |\d+\. )", lines[i]):
                para.append(lines[i])
                i += 1
            if not para:
                para, i = [line], i + 1
            out.append(f"<p>{inline(' '.join(para), page)}</p>")
    return "\n".join(out)


# ---------- Page shell ----------

# Applied before the page paints, so a saved theme or text size never flashes.
SAVED_LOOK = ('<script>try{for(const k of ["theme","size","nav","motion","guess"]){'
              'const v=localStorage.getItem("ael."+k);if(v)document.documentElement.dataset[k]=v}}catch{}</script>')
NO_JS = ('<noscript><style>#menu,#aa,#search{display:none}'
         '@media (max-width:860px){nav{display:block;position:static;width:auto;border:0}}</style></noscript>')


def buttons(setting, choices):
    return f'<div data-set="{setting}">' + "".join(
        f'<button data-v="{v}" aria-pressed="false">{label}</button>' for v, label in choices) + "</div>"


SETTINGS = (
    '<div id="settings" role="group" aria-label="Settings" hidden>'
    '<p>Theme</p>' + buttons("theme", [("", "Auto"), ("light", "Light"), ("sepia", "Sepia"), ("dark", "Dark")])
    + '<p>Text size</p>' + buttons("size", [("small", "Small"), ("", "Normal"), ("large", "Large")])
    + '<p>Motion</p>' + buttons("motion", [("", "On"), ("off", "Off")])
    + '<p>"Guess first" prompts</p>' + buttons("guess", [("", "On"), ("off", "Off")])
    + '<p>Progress</p><div><button id="export">Export progress</button><button id="import">Import progress</button>'
      '<button id="reset">Reset progress</button></div>'
      '<input type="file" id="import-file" accept="application/json,.json" aria-label="Progress file" hidden>'
      '<p id="settings-status" role="status"></p></div>'
)


def badge(p, drafts):
    return ' <span class="badge">Draft</span>' if drafts and p["status"] == "draft" else ""


def shell(p, module, modules, body, title, drafts):
    slug = p["slug"]
    nav = []
    for m in modules:
        links = []
        for q in m["pages"]:
            here = ' class="here" aria-current="page"' if q["slug"] == slug else ""
            links.append(f'<a{here} data-page="{q["slug"]}" href="{q["slug"]}.html">'
                         f'{html.escape(q["nav"])}{badge(q, drafts)}</a>')
        if m["id"] == "home":
            nav.extend(links)
        else:
            is_open = " open" if m["id"] == module["id"] else ""
            nav.append(f'<details{is_open}><summary>{html.escape(m["title"])}</summary>{"".join(links)}</details>')
    script = '<script type="module" src="js/app.js"></script>' if (ROOT / "src" / "app.js").exists() else ""
    full = NAME if slug == "index" else f"{title} · {NAME}"
    return f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{html.escape(full)}</title><link rel="icon" href="logo.svg" type="image/svg+xml"><link rel="stylesheet" href="style.css">{SAVED_LOOK}{NO_JS}</head>
<body data-page="{slug}" data-module="{module['id']}">
<a class="skip" href="#main">Skip to content</a>
<header><button id="menu" aria-label="Contents" aria-expanded="false">☰</button>
<a class="brand" href="index.html" aria-label="{NAME}, home"><img src="logo.svg" alt="" width="28" height="28"><strong>{NAME}</strong></a>
<input id="search" type="search" aria-label="Search the lab" placeholder="Search" autocomplete="off">
<button id="aa" aria-label="Settings" aria-expanded="false" aria-controls="settings">Aa</button>
<a class="book" href="../index.html">← <span class="long">The Analyst's Edge</span><span class="short">Book</span></a>
<div id="results"></div><p id="results-status" class="sr-only" role="status"></p>
{SETTINGS}</header>
<nav aria-label="Pages">{''.join(nav)}</nav><main id="main" tabindex="-1">{body}</main>
{script}</body></html>"""


def dashboard(modules, rendered, drafts):
    out = ['<div id="dashboard"><p id="continue" hidden></p><h2 id="your-progress">Your progress</h2>']
    for m in modules:
        if not m["id"].startswith("m"):
            continue
        slugs = [p["slug"] for p in m["pages"]]
        sims = [s for slug in slugs for s in rendered[slug][1].sims]
        qa = [qid for slug in slugs for qid, _ in rendered[slug][1].questions]
        links = "".join(f'<li><a href="{p["slug"]}.html">{html.escape(p["nav"])}</a>{badge(p, drafts)}</li>'
                        for p in m["pages"])
        out.append(
            f'<section class="mod" data-pages="{" ".join(slugs)}" data-sims="{" ".join(sims)}" data-qa="{" ".join(qa)}">'
            f'<h3>{html.escape(m["title"])}</h3><p class="stats">'
            f'<span>Pages done: <b data-stat="pages">0 / {len(slugs)}</b></span> '
            f'<span>Simulations finished: <b data-stat="sims">0 / {len(sims)}</b></span> '
            f'<span>Breaks fixed: <b data-stat="breaks">0</b></span> '
            f'<span>Interview questions nailed: <b data-stat="qa">0 / {len(qa)}</b></span></p><ul>{links}</ul></section>')
    if len(out) == 1:
        out.append("<p>No module is ready yet.</p>")
    return "".join(out) + "<noscript><p>Saving progress needs JavaScript.</p></noscript></div>"


def load_terms():
    terms = {}
    for e in read_json(ROOT / "data" / "glossary.json"):
        terms[e["term"].lower()] = terms[e["id"]] = e["id"]
    return terms


def main(argv):
    drafts = "--drafts" in argv
    modules = []
    for m in read_json(ROOT / "pages.json")["modules"]:
        # The home page is always built: every page links to it.
        pages = [p for p in m["pages"] if drafts or p["status"] == "ready" or p["slug"] == "index"]
        if pages:
            modules.append({**m, "pages": pages})
    terms = load_terms()

    rendered = {}  # slug -> (body, Page, title)
    order = sorted((p["slug"] for m in modules for p in m["pages"]), key=lambda s: s == "index")  # home last
    for slug in order:
        source = ROOT / "content" / f"{slug}.md"
        if not source.exists():
            raise BuildError(f"pages.json lists {slug} but content/{slug}.md is missing")
        md = source.read_text(encoding="utf-8")
        page = Page(slug, terms)
        extra = {"modules": [m for m in modules if m["id"].startswith("m")]}
        if slug == "index":
            extra["dashboard"] = dashboard(modules, rendered, drafts)
        body = render(md, page, extra)
        title = re.search(r"<h1[^>]*>(.*?)</h1>", body)
        if not title:
            raise BuildError(f"content/{slug}.md has no '# Title'")
        rendered[slug] = (body, page, plain(title.group(1)))

    if SITE.exists():
        shutil.rmtree(SITE)
    SITE.mkdir()
    course = [p["slug"] for m in modules if m["id"].startswith("m") for p in m["pages"]]
    index = []  # search entries: title, url, kind, extra words
    for m in modules:
        for p in m["pages"]:
            slug = p["slug"]
            body, page, title = rendered[slug]
            meta = ""
            if m["id"] != "home":
                meta = f'<p class="meta">{html.escape(m["title"])}{badge(p, drafts)}</p>'
            elif badge(p, drafts):
                meta = f'<p class="meta">{badge(p, drafts)}</p>'
            foot = ""
            if slug in course:
                at = course.index(slug)
                prev = f'<a href="{course[at - 1]}.html">← Previous</a>' if at else "<span></span>"
                nxt = f'<a href="{course[at + 1]}.html">Next →</a>' if at + 1 < len(course) else "<span></span>"
                foot = ('<p class="done"><button id="done" aria-pressed="false">Mark complete</button></p>'
                        f'<div class="pager">{prev}{nxt}</div>')
            (SITE / f"{slug}.html").write_text(shell(p, m, modules, meta + body + foot, title, drafts), encoding="utf-8")

            index.append({"t": title, "u": f"{slug}.html", "k": "Page", "x": p["nav"]})
            if slug == "glossary":
                index.extend({"t": e["term"], "u": f"glossary.html#{e['id']}", "k": "Term", "x": e["short"]}
                             for e in read_json(ROOT / "data" / "glossary.json"))
            else:
                index.extend({"t": text, "u": f"{slug}.html#{anchor}", "k": "Section", "x": title}
                             for anchor, text in page.headings)
            index.extend({"t": text, "u": f"{slug}.html#{qid}", "k": "Question", "x": title}
                         for qid, text in page.questions)

    shutil.copytree(ROOT / "assets", SITE, dirs_exist_ok=True)
    shutil.copytree(ROOT / "src", SITE / "js", dirs_exist_ok=True)
    shutil.copytree(ROOT / "data", SITE / "data", dirs_exist_ok=True)
    (SITE / "data" / "search.json").write_text(json.dumps(index, separators=(",", ":"), ensure_ascii=False),
                                               encoding="utf-8")
    (SITE / "manifest.json").write_text(json.dumps({"drafts": drafts}), encoding="utf-8")
    print(f"Built {len(rendered)} pages{' (drafts included)' if drafts else ''}")


if __name__ == "__main__":
    try:
        main(sys.argv[1:])
    except BuildError as error:
        sys.exit(f"Build failed: {error}")
