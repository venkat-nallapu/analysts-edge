# AI Engineering Lab

A static study site. `PLAN.md` is the spec; `DECISIONS.md` records choices made while building.

No packages to install: Python 3 builds it, vanilla JavaScript runs it, Node 22 tests it.

## Build and preview

```bash
python3 ai-engineering-lab/build.py --drafts
```

```bash
python3 -m http.server 8000 -d ai-engineering-lab/site
```

Open http://localhost:8000. ES modules do not load from `file://`.
Without `--drafts`, only pages marked `ready` in `pages.json` are built (plus the home page).
The "← The Analyst's Edge" link points outside this site, so it only works once the lab is deployed under `/lab/`.

## Checks (all four must pass)

```bash
python3 ai-engineering-lab/build.py --drafts
```

```bash
node --test ai-engineering-lab/tests/
```

```bash
python3 -m unittest discover -s ai-engineering-lab/tests -p 'test_*.py'
```

```bash
python3 ai-engineering-lab/tools/check_site.py
```

## Adding things

- **Page:** list it in `pages.json` and add `content/<slug>.md`. Directives are listed at the top of `build.py`.
- **Simulation:** add `src/sims/<id>.js` (shape in PLAN.md 6.1, `src/sims/demo.js` is a small example), then
  `:::sim <id>` on a page. Its "Real code" tabs go in `data/code/<id>.json`, keyed by step id.
- **New test file:** name it `tests/<name>.test.mjs`; `tests/index.js` picks it up.
- **Exercise:** `exercises/<id>.py`, then `:::exercise <id>`. The file has this shape:

```text
"""Title

Task:
...
Signature:
...
Example:
...
Hints:
- ...
- ...
What interviewers check:
- ...
"""

# --- solution ---
...
# --- tests ---
import unittest
...
if __name__ == "__main__":
    unittest.main()
```
