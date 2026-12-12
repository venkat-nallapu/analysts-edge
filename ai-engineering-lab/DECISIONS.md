# Decisions

One line per choice where PLAN.md was ambiguous, then a 5-line summary per task.

## Choices
- 2026-12-12 A1: the home page is built even while it is `draft`, because every page links to it. Other draft pages are not written at all without `--drafts`.
- 2026-12-12 A1: the build deletes `site/` first, so draft pages never linger after a non-draft build.
- 2026-12-12 A1: "Real code" tabs are rendered at build time into `<template>` elements inside the sim box; the engine clones them.
- 2026-12-12 A1: exercise docstrings use the headings Task, Signature, Example, Hints, What interviewers check (see README); each file ends with a `unittest.main()` guard.
- 2026-12-12 A1: interview blocks use `<h3>`, not the plan's `<h4>`, because the site check rejects a heading that jumps from h2 to h4.
- 2026-12-12 A1: added `:::breaks <id>`, `:::glossary` and `:::dashboard` directives, and `site/manifest.json` so the site check knows if drafts were built.
- 2026-12-12 A1: stub data (`data/*/demo.*`, `exercises/demo_mean.py`, demo blocks on About) exists only to show the renderers working. Remove it with the demo sims (G3).

## Task summaries
### A1 Scaffold and build script (2026-12-12)
1. Built: build.py, pages.json (32 pages, all draft), content stubs, style.css, fonts, logo, check_site.py, README.
2. Directives render: sim, breaks, interview, note, exercise, glossary, dashboard, [[term]].
3. Skipped: nothing. The sim and Real code markup were first exercised by A2's demo sim.
4. Deviation: h3 instead of h4 in interview blocks; stub data files beyond the Files column.
5. Checked: draft and non-draft builds, check_site clean.

### A2 Simulation engine (2026-12-12)
1. Built: stepper.js, svg.js, rng.js, table.js, quiz.js, app.js, demo sim on About (with one Break it card), three test files.
2. Extra files: tests/index.js and two package.json files (Node 22 does not search a directory given to `node --test`), tests/helpers.mjs, data/demo.json.
3. Choices: hash steps are 1-based; "Guess first" appears when Next is pressed on the step that has `ask`; Play is `play: true` plus a `progress` argument to `view`.
4. Checked in headless Chromium: back/next/restart, dots, keyboard, live region, table, Real code, guess, knobs, hash reload, motion off, break run and fix.
5. Not checked: screen reader, touch on a real phone, Firefox and Safari.

### A3 Progress, settings, home (2026-12-12)
1. Built: store.js, dashboard, settings (theme, size, motion, guess, export, import, reset), Mark complete, nav ticks, continue link, interview self-rating and quiz saving, store.test.mjs.
2. Choices: `qa` entries also keep their Leitner `box`; reset clears progress but keeps reading settings; theme has an "Auto" choice.
3. check_site allows `localStorage` only in lib/store.js and the small script in `<head>`.
4. Checked in headless Chromium: progress survives reload, export, reset and import restore it, only `ael.` keys are written.
5. A copy with only M1 marked ready showed only M1 on the dashboard.

### A4 Charts, glossary, search (2026-12-12)
1. Built: charts.js (six charts and chartTable), 82 glossary terms, glossary page, search over titles, headings, terms and interview questions.
2. Extra: demo-charts sim on About, so every chart has a visible demo and table view; remove both demo sims in G3.
3. Choices: at most five series per chart; series colours validated for light, sepia and dark (light and sepia contrast relies on the text labels and tables).
4. Not done: the glossary definitions have had no accuracy review yet (no -ACC task covers milestone A).
5. Checked in headless Chromium: all six charts in three themes, glossary anchors, search, Escape, 360 px width and tap targets.

## Milestone B choices
- 2026-12-12 B1: lexicon weights differ from the plan's examples (`refund` and `money back` weigh 2, `plan` 0.6), so q1 retrieves both d01 facts at the default chunk size.
- 2026-12-12 B1: defaults are 200 characters, no overlap, split on sentences. With sentence splitting, overlap repeats only whole sentences that fit in it.
- 2026-12-12 B1: the planted instruction takes effect when a retrieved chunk holds at least half of it, not for any chunk of d12.
- 2026-12-12 B1: the context budget covers the whole prompt (tokens estimated as characters / 4); chunks are cut from the end of the list.
- 2026-12-12 B1: `queries.json` also has `conflicts` (rival facts) and a made-up answer for every preset; corpus documents have `family` so the newest-version filter knows d05 and d06 are one document.

### B1 RAG data and libraries (2026-12-12)
1. Built: corpus.json (12 documents), lexicon.json (246 entries), queries.json, rerank.json, chunk.js, toyembed.js, bm25.js, rag.js.
2. Tests: toyembed, bm25, chunk, rag-answer, plus a shared tests/rag-data.mjs.
3. rerank.json is hand-set for the relevant chunks and a fixed low value for the rest; it is not real cross-encoder output.
4. Corpus wording was tuned until the plan's lessons held (q2 stale price, q3 vector miss and keyword hit, q6 injection).
5. BM25 uses a 30-word stop list.

### B2 1.1 Indexing (2026-12-12)
1. Built: m1-chunking sim (6 steps, 3 breaks), data/code/m1-chunking.json (3 snippets), content/m1-rag-indexing.md.
2. Choices: documents and chunks are picked with selects instead of tapping the picture.
3. Outside the Files column: `text` knob type in stepper.js, vectorBars, pointMap and paragraph in charts.js, styles.
4. Not verified: library snippets are only syntax-parsed.
5. Checked: render tests; headless Chromium at desktop and 360 px, all breaks run and fixed.

### B3 1.2 Answering (2026-12-12)
1. Built: m1-query sim (7 steps, 5 breaks), data/code/m1-query.json, content/m1-rag-query.md.
2. Choices: a typed question gets real retrieval, but made-up answers exist only for the preset questions.
3. Known cosmetic point: the speech emoji in step 1 needs an emoji font.
4. Not verified: library snippets are only syntax-parsed.
5. Checked: as B2, plus a typed question surviving a reload.

### B4 1.3 Hybrid and reranking (2026-12-12)
1. Built: m1-hybrid sim (5 steps, 2 breaks), data/code/m1-hybrid.json, content/m1-rag-advanced.md.
2. Choices: reranker latency is illustrative (3 to 8 ms per candidate); rerank scores are made up.
3. On this corpus hybrid without reranking does worse than vector search on q1 and q4. Kept, to teach "measure it".
4. Not verified: library snippets are only syntax-parsed.
5. Checked: RRF and recall tables in rag-answer tests; headless Chromium.

### B5 M1 interview and flashcards (2026-12-12)
1. Built: data/interview/m1.json (15 questions), data/flashcards.json (24 M1 cards), interview blocks on the three pages.
2. Extra file: tests/data.test.mjs; its failure-atlas test is skipped until failures.json exists.
3. Extra questions beyond the outline: embeddings (q14) and exact error codes (q15).
4. Not done: accuracy review (B8).
5. Checked: data test and deep links.

### B6 Interview hub and flashcards page (2026-12-12)
1. Built: content/interview.md (mock, filtered list, two design walkthroughs), content/flashcards.md, src/lib/mock.js, tests/mock.test.mjs.
2. Outside the Files column: `:::hub` and `:::flashcards` in build.py, their wiring in app.js, styles. The deck script lives in mock.js.
3. Choices: hub questions are read from the built page, so drafts cannot appear; a mock topic is the page a question belongs to (Partly counts half); "due" means rated before and due today or earlier.
4. Choices: walkthroughs link to no lab pages; new flashcards count as due; a missed card returns four cards later.
5. Checked in headless Chromium: full 10-question mock, timer, filters, Leitner dates, deck keys, 360 px; a copy with one M1 page ready showed only its 6 questions.

### B7 M1 Practice page (2026-12-12)
1. Built: three exercises (cosine top-k, chunker, RRF), tests/test_exercises.py, content/m1-practice.md (walkthrough and RAG project).
2. Choices: to test an attempt, the learner replaces the solution section of the exercise file.
3. Not verified: the walkthrough was never run with real libraries or a model, only with stand-ins for them.
4. B8 should check: versions, the Ollama URL and model name, the 256 word-piece limit, the Chroma calls.
5. Checked: unittest runs 19 tests; hints and solutions render collapsed; headless Chromium.

## B8 — M1-ACC accuracy review (2026-12-12, Claude Opus 5.5)
1. Reviewed: pages 1.1–1.3 (text, quizzes, 30-second summaries), all text in the m1 sims including breaks, 15 interview answers (short, points, follow-ups, weak answers), 24 M1 flashcards, all 82 glossary terms, 10 code snippets, and the practice page (walkthrough, exercises, RAG project).
2. Ran the standard-library snippets (chunker, RRF, build_messages, context_recall). Their printed outputs match the comments. Checked the library snippets' APIs against their documented behaviour: sentence-transformers encode with normalize_embeddings, CrossEncoder raw logits for ms-marco-MiniLM-L-6-v2, rank_bm25 BM25Okapi.get_scores, Chroma PersistentClient/upsert/query, the Ollama OpenAI-compatible /v1 endpoint, llama3.2, and the 256 word-piece limit of all-MiniLM-L6-v2. None of them were run with the real libraries installed.
3. Fixed: m1-q14 said cosine similarity is "the angle"; it now says "the cosine of the angle". m1-query step 3 said "0 means nothing in common"; it now says "0 means no shared ideas", and adds that real embeddings rarely reach 0, so only the ranking matters.
4. Accepted as is: the illustrative reranker latency (150–400 ms, labelled) and the made-up rerank scores (labelled in `real`).
5. Watch item: Chroma 1.x prefers `configuration=` over `metadata={"hnsw:space": ...}`. The metadata form is still accepted but may be deprecated later. Recheck when a project pins Chroma ≥ 1.
Sign-off: M1 content is accurate for interview use. Signed off 2026-12-12.

## B9 — Milestone B finish (2026-12-12, Claude Opus 5.5)
1. Marked ready: index, m1-rag-indexing, m1-rag-query, m1-rag-advanced, m1-practice, interview, flashcards, glossary, about. Everything else stays draft.
2. A build without --drafts makes 9 pages and passes check_site. No built page links to a draft page. Node: 121 pass, 1 skipped (failure atlas). Python: OK.
3. Headless Chromium: all 9 pages load with no console errors at 360 px, the query page also at 1280 px, the injection break in dark mode, and a deep link opens the right step.
4. Fixed: the "💬 Customer" label showed an empty box without an emoji font; it is now plain text, "Customer asks".
5. Known gaps: the About page still shows the A2/A4 demo sims until G3; there is no screen reader, real phone, Firefox or Safari check; on Home, the module's page list is indented a lot inside its card (cosmetic).
