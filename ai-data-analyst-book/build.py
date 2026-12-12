#!/usr/bin/env python3
"""Build the static book site. No dependencies: python3 build.py  ->  site/

Chapters live in chapters/NNN.md (e.g. chapters/009.md). Supported Markdown:
headings, paragraphs, lists, tables, fenced code, blockquotes, **bold**,
*italic*, `code`, [links](url). Raw HTML blocks (starting with '<') pass through.
Quiz blocks:
    :::quiz
    Q: question
    - wrong option
    * right option
    A: explanation
    :::
"""
import html
import json
import re
from pathlib import Path

ROOT = Path(__file__).parent
SITE = ROOT / "site"
BOOK = json.loads((ROOT / "outline.json").read_text())


def inline(text):
    codes = []

    def stash(m):
        codes.append(f"<code>{html.escape(m.group(1))}</code>")
        return f"\x00{len(codes) - 1}\x00"

    text = re.sub(r"`([^`]+)`", stash, text)
    text = html.escape(text, quote=False)
    text = re.sub(r"\[([^\]]+)\]\(([^)\s]+)\)", r'<a href="\2">\1</a>', text)
    text = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", text)
    text = re.sub(r"(?<!\*)\*([^*\s][^*]*?)\*(?!\*)", r"<em>\1</em>", text)
    return re.sub(r"\x00(\d+)\x00", lambda m: codes[int(m.group(1))], text)


def quiz(lines):
    out, q, opts = ['<div class="quiz">'], None, []
    for line in lines:
        if line.startswith("Q: "):
            q, opts = line[3:], []
        elif line.startswith(("- ", "* ")):
            opts.append((line[2:], line[0] == "*"))
        elif line.startswith("A: "):
            buttons = "".join(
                f'<button data-ok="{int(ok)}">{inline(o)}</button>' for o, ok in opts
            )
            out.append(
                f'<div class="q"><p><strong>{inline(q)}</strong></p>{buttons}'
                f'<p class="why" hidden>{inline(line[3:])}</p></div>'
            )
    return "".join(out) + "</div>"


def render(md):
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
            out.append(f"<pre><code>{html.escape(chr(10).join(lines[i + 1:j]))}</code></pre>")
            i = j + 1
        elif line == ":::quiz":
            j = lines.index(":::", i)
            out.append(quiz(lines[i + 1:j]))
            i = j + 1
        elif line.startswith("<"):
            j = i
            while j < len(lines) and lines[j].strip():
                j += 1
            out.append("\n".join(lines[i:j]))
            i = j
        elif m := re.match(r"^(#{1,4}) (.*)", line):
            n, text = len(m.group(1)), m.group(2)
            slug = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
            out.append(f'<h{n} id="{slug}">{inline(text)}</h{n}>')
            i += 1
        elif line.startswith("|"):
            rows = []
            while i < len(lines) and lines[i].startswith("|"):
                rows.append([c.strip() for c in lines[i].strip("|").split("|")])
                i += 1
            head = "".join(f"<th>{inline(c)}</th>" for c in rows[0])
            body = "".join(
                "<tr>" + "".join(f"<td>{inline(c)}</td>" for c in r) + "</tr>"
                for r in rows[2:]
            )
            out.append(f'<div class="scroll"><table><tr>{head}</tr>{body}</table></div>')
        elif line.startswith(">"):
            quote = []
            while i < len(lines) and lines[i].startswith(">"):
                quote.append(lines[i][1:].strip())
                i += 1
            out.append(f"<blockquote>{inline(' '.join(quote))}</blockquote>")
        elif list_re.match(line):
            tag, items = ("ul" if line.startswith("-") else "ol"), []
            while i < len(lines) and list_re.match(lines[i]):
                items.append(f"<li>{inline(list_re.sub('', lines[i], count=1))}</li>")
                i += 1
            out.append(f"<{tag}>{''.join(items)}</{tag}>")
        else:
            para = []
            while i < len(lines) and lines[i].strip() and not re.match(r"^(```|#|\||>|<|:::|- |\d+\. )", lines[i]):
                para.append(lines[i])
                i += 1
            if not para:
                para, i = [line], i + 1
            out.append(f"<p>{inline(' '.join(para))}</p>")
    return "\n".join(out)


def hide_answers(body):
    """In "Interview corner", show each question and fold its answer away."""
    def fold(section):
        return re.sub(
            r"<p><strong>(.+?)</strong>\s*(.+?)</p>",
            r'<details class="qa"><summary><strong>\1</strong> <span>Show answer</span></summary><p>\2</p></details>',
            section.group(0),
        )

    return re.sub(r'<h2 id="[^"]*interview-corner">.*?(?=<h2 |\Z)', fold, body, flags=re.S)


def toc(body, minutes):
    """The "On this page" list, built from the chapter's section headings."""
    items = "".join(
        f'<li><a href="#{slug}">{re.sub(r"<[^>]+>", "", text)}</a></li>'
        for slug, text in re.findall(r'<h2 id="([^"]+)">(.*?)</h2>', body)
    )
    return (f'<details id="toc" data-min="{minutes}"><summary>On this page '
            f'<span id="left">· {minutes} min left</span></summary><ul>{items}</ul></details>')


# Applied before the page paints, so a saved theme or text size never flashes.
SAVED_LOOK = ('<script>try{for(const k of ["theme","size","nav"]){const v=localStorage.getItem(k);'
              'if(v)document.documentElement.dataset[k]=v}}catch{}</script>')


def page(title, body, num=None):
    here = ' class="home here" aria-current="page"' if title == BOOK["title"] else ' class="home"'
    nav = [f'<a{here} href="index.html">⌂ Home</a>']
    for part in BOOK["parts"]:
        current = " open" if any(n == num for n, _ in part["chapters"]) else ""
        nav.append(f"<details{current}><summary>{html.escape(part['title'])}</summary>")
        for n, t in part["chapters"]:
            here = ' class="here" aria-current="page"' if n == num else ""
            nav.append(f'<a{here} data-ch="{n}" href="ch{n:02}.html">{n}. {html.escape(t)}</a>')
        nav.append("</details>")
    return f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{html.escape(title)}</title><link rel="icon" href="logo.svg" type="image/svg+xml"><link rel="stylesheet" href="style.css">{SAVED_LOOK}</head>
<body{' class="has-toc" data-chapter="%d"' % num if num else ""}><header><button id="menu" aria-label="Contents" aria-expanded="false" title="Show or hide contents (f)">☰</button>
<a class="brand" href="index.html"><img src="logo.svg" alt="" width="28" height="28"><strong class="long">{html.escape(BOOK['title'])}</strong><strong class="short">Home</strong></a>
<a href="flashcards.html">Flashcards</a>
<input id="search" aria-label="Search the book" placeholder="Search the book  (Ctrl+K)" autocomplete="off">
<button id="aa" aria-label="Reading settings" aria-expanded="false">Aa</button>
<div id="results"></div>
<div id="settings" hidden><p>Theme</p><div data-set="theme"><button data-v="">Auto</button><button data-v="light">Light</button><button data-v="sepia">Sepia</button><button data-v="dark">Dark</button></div>
<p>Text size</p><div data-set="size"><button data-v="small">Small</button><button data-v="">Medium</button><button data-v="large">Large</button></div></div>
<div id="progress"></div></header>
<nav>{''.join(nav)}</nav><main>{body}</main>
<script src="data.js"></script><script src="app.js"></script></body></html>"""


def main():
    SITE.mkdir(exist_ok=True)
    chapters = [c for p in BOOK["parts"] for c in p["chapters"]]
    index, cards = [], []
    for n, title in chapters:
        src = ROOT / "chapters" / f"{n:03}.md"
        if src.exists():
            md = src.read_text()
            body = render(md)
            minutes = max(1, round(len(md.split()) / 180))
            meta = f'<p class="meta">Chapter {n} · about {minutes} min read</p>'
            done = f'<label class="done"><input type="checkbox" data-done="{n}"> I have finished this chapter</label>'
            text = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", body))
            index.append({"n": n, "t": title, "x": html.unescape(text)})
            # Flashcards come from "## Flashcards" lines: - question :: answer
            for q, a in re.findall(r"^- (.+?) :: (.+)$", md, re.M):
                cards.append({"n": n, "q": inline(q), "a": inline(a)})
            body = re.sub(r"<li>(.+?) :: (.+?)</li>", r"<li><strong>\1</strong> — \2</li>", body)
            body = hide_answers(body)
            contents = toc(body, minutes)
        else:
            meta, done = f'<p class="meta">Chapter {n}</p>', ""
            body = "<p>This chapter is not written yet.</p>"
            contents = ""
        pager = '<div class="pager">'
        pager += f'<a href="ch{n - 1:02}.html">← Previous</a>' if n > 1 else "<span></span>"
        pager += f'<a href="ch{n + 1:02}.html">Next →</a>' if n < len(chapters) else "<span></span>"
        content = f"{meta}<h1>{html.escape(title)}</h1>{contents}{body}{done}{pager}</div>"
        (SITE / f"ch{n:02}.html").write_text(page(title, content, n))

    written = {c["n"] for c in index}
    home = [f"<h1>{html.escape(BOOK['title'])}</h1><p class='meta'>{html.escape(BOOK['subtitle'])}</p><p id='continue' hidden></p>",
            f"<p>{len(chapters)} chapters · {len(BOOK['parts'])} parts · {len(written)} written so far</p>",
            '<aside class="lab"><p><strong>New: AI Engineering Lab.</strong> Step through RAG, agents and '
            'inference with interactive simulations, plus interview practice.</p>'
            '<a href="lab/index.html">Open the Lab →</a></aside>']
    for part in BOOK["parts"]:
        ns = ",".join(str(n) for n, _ in part["chapters"])
        home.append(f"<h2>{html.escape(part['title'])} <small data-part='{ns}'></small></h2><ul class='toc'>")
        for n, t in part["chapters"]:
            soon = "" if n in written else " <small>coming soon</small>"
            home.append(f'<li><a href="ch{n:02}.html">{n}. {html.escape(t)}</a>{soon}</li>')
        home.append("</ul>")
    (SITE / "index.html").write_text(page(BOOK["title"], "".join(home)))
    options = "".join(f'<option value="{n}">{n}. {html.escape(t)}</option>' for n, t in chapters if n in written)
    flash = ('<h1>Flashcards</h1>'
             f'<p class="deck"><label>Cards from <select id="from"><option value="0">All chapters</option>{options}</select></label>'
             ' <button id="shuffle">Shuffle</button> <button id="restart">Start over</button></p>'
             '<p class="meta" id="count" aria-live="polite"></p><div id="card" aria-live="polite"></div>'
             '<p class="answers"><button id="flip">Show answer</button> <button id="again">Again</button> '
             '<button id="got">Got it</button> <button id="next">Skip</button></p>'
             '<p class="meta">Keys: Space shows the answer, → got it (or skip), ← again.</p>')
    (SITE / "flashcards.html").write_text(page("Flashcards", flash))
    data = json.dumps({"index": index, "cards": cards}).replace("</", "<\\/")
    (SITE / "data.js").write_text(f"window.BOOK={data};")
    for name in ("style.css", "app.js", "logo.svg"):
        (SITE / name).write_text((ROOT / "assets" / name).read_text())
    (SITE / "fonts").mkdir(exist_ok=True)
    for font in (ROOT / "assets" / "fonts").iterdir():
        (SITE / "fonts" / font.name).write_bytes(font.read_bytes())
    print(f"Built {len(chapters)} chapter pages ({len(written)} written), {len(cards)} flashcards")


if __name__ == "__main__":
    main()
