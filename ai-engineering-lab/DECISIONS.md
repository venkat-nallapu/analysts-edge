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

## Milestone C (C1, C2 and the build part of C3)

### C1 0.1 Tokens, sampling, context (2026-12-12)
1. Built: tokens.js, three sims (m0-tokens, m0-sampling, m0-context), code snippets, content/m0-foundations.md, tokens.test.mjs.
2. Outside the Files column: a `count` knob type and step `actions` buttons in stepper.js ("Sample again", "Add 10 turns", summarise/truncate), and one style rule.
3. Choices: token pieces are typed text, a space shows as a dot; top-p defaults to 0.9; a chat turn is 150 tokens so one "Add 10 turns" overflows.
4. No Break it section on 0.1: the plan gives these sims no scenarios.
5. Checked: render tests; headless Chromium at desktop and 360 px. Hindi glyphs were not checked: this machine has no Devanagari font.

### C2 0.2 Inference (2026-12-12)
1. Built: m0-inference sim (6 steps, 3 breaks), data/m0/inference.json, code snippets, content/m0-inference.md, inference.test.mjs.
2. Choices: one precision setting covers weights and KV cache (int8 1 byte, int4 0.5); memory counts prompt plus 200 output tokens; no cache means earlier tokens are reprocessed at the prefill speed.
3. Made up: quality scores 90/89/86; decode speed-ups and batch figures are the plan's illustrative ones.
4. Break atlas ids infer-kv-oom, infer-no-kv-cache, infer-long-prompt need entries when failures.json is written.
5. Checked: inference tests, all three breaks run and fixed in the browser.

### C3 build part: M0 interview, cards, practice (2026-12-12)
1. Built: data/interview/m0.json (10), 20 M0 flashcards, exercises m0_softmax_temp, m0_top_p, m0_cost_estimate, content/m0-practice.md.
2. Outside the Files column: `:::interview` blocks on pages 0.1 (questions 1–6) and 0.2 (7–10).
3. Not done: M0-ACC review and flip to ready (both run separately).
4. Not verified: the walkthrough script ran only with stand-ins; transformers and tiktoken snippets were only syntax-checked.
5. Checked: unittest runs 34 tests; hub lists 25 questions; M1 browser checks still pass.

## C3 (rest) — M0-ACC accuracy review and finish (2026-12-12, Claude Opus 5.5)
1. Reviewed: pages 0.1 and 0.2 (text, quizzes, summaries), 10 M0 interview answers, 20 M0 flashcards, inference.json, 9 code snippets, the practice page (peek.py walkthrough and profiler project).
2. Verified numbers: Mistral 7B is 32 layers, 8 KV heads, head size 128 → 131,072 bytes per token at fp16; 4,000 tokens ≈ 0.52 GB, × 32 users ≈ 16.8 GB; weights 14 / 7 / 3.5 GB; 32 users at 700 tok/s total ≈ 22 tok/s each. Speed-ups, quality scores and batching figures are labelled illustrative.
3. Ran the standard-library snippets (fit, kv_bytes_per_token, softmax, top_p); outputs are sensible. Checked the APIs of the others: tiktoken o200k_base and decode_single_token_bytes, OpenAI streaming, BitsAndBytesConfig nf4, SmolLM2-135M on HF, and Mistral-7B-Instruct-v0.3 being gated (the note says so).
4. Fixed: the KV snippet claimed head size is read from the config; Mistral's config gives it as hidden_size / num_attention_heads (4096 / 32 = 128). The comment and note now say so.
5. Marked ready: m0-foundations, m0-inference, m0-practice. Not verified: Devanagari rendering of the Hindi example (no Devanagari font on this machine; check on a real device). The failure-atlas entries infer-kv-oom, infer-no-kv-cache and infer-long-prompt are owed to G1.
Sign-off: M0 content is accurate for interview use. Signed off 2026-12-12.

## Milestone D (D1–D4 and the build part of D5), 2026-12-12

### Choices that depart from the plan or the brief
1. MCP: the current specification (revision 2026-07-28) has no initialize handshake. The page teaches server/discover, tools/list, tools/call and shows initialize under "Older servers start differently".
2. MCP Python SDK: version 2 renamed `FastMCP` to `MCPServer`. Snippets use `mcp>=2` and say that the class was FastMCP before.
3. Engine change, outside the Files column: a sim may give `stepsFor(data, knobs)` instead of `steps`; knob labels may be functions and knobs may have `hidden(knobs)`; a step may name its code tab with `code`. Tests updated to match, and `stepIndex` now takes the list of steps.
4. Traces live in data/agent/traces/. Extra fields: `title`, `id`, `flag`, tool `error`, and a `harness` role (0 tokens) for retries, confirmations and stops.
5. The system prompt gives today's date and the "only if rain is likely" rule, so "this Friday" and the overflow story make sense.
6. In the overflow runs the agent searches courts before checking the weather; otherwise dropping the rule would not change the outcome.
7. Page 3.3 picks a pattern with a select and a button (the plan says radio buttons).
8. Added a `workflow` glossary entry.

### D1–D2 3.1 The agent loop
1. Built: tools.json, 11 traces, m3-loop sim (5 breaks), 3 code snippets, content/m3-agent-loop.md, agent-traces.test.mjs.
2. Made up: every trace, token counts, and a cost rate of ₹0.30 per 1,000 tokens (stated on the page).

### D3 3.2 Tool calling and MCP
1. Built: m3-tools sim (6 steps, 2 breaks), data/agent/mcp.json, 3 snippets, content/m3-agent-tools.md.
2. Made up: 150 tokens per tool, a 16,000-token window, the six servers and the poisoned description.
3. Checked: the three snippets ran against mcp 2.3.0 in a throwaway virtualenv.

### D4 3.3 Orchestration patterns
1. Built: m3-patterns sim (5 patterns, 3 breaks), data/agent/patterns.json, 2 snippets, content/m3-agent-patterns.md.
2. Made up: all call times, token counts and quality scores (stated on the page).

### D5 build part
1. Built: data/interview/m3.json (15), 20 flashcards, exercises m3_agent_loop, m3_validate_args, m3_tool_router, content/m3-practice.md.
2. The walkthrough agent and server ran against mcp 2.3.0 with a scripted fake model. No real model was called, and the `openai` calls were not run.
3. Not done: M3-ACC review and flip to ready.

## D5 (rest) — M3-ACC accuracy review and finish (2026-12-12, Claude Opus 5.5)
1. Reviewed: pages 3.1–3.3 (text, quizzes, summaries), 15 M3 interview answers, 20 M3 flashcards, data/agent/mcp.json, the sims' "How real is this?" notes, 8 code snippets and the practice page.
2. Verified MCP independently, not from the build session's notes:
   - modelcontextprotocol.io lists revision 2026-07-28 as the latest.
   - Its changelog removes the initialize/notifications/initialized handshake and adds the required server/discover. It moves protocol version and client capabilities into each request's _meta, requires resultType ("complete" / "input_required") on all results, and requires ttlMs and cacheScope ("public"/"private") on discover and list results.
   - The lifecycle page describes legacy fallback to initialize.
   - DiscoverResult.supportedVersions is confirmed in the SDK.
3. Verified the SDK from the mcp 2.3.0 wheel on PyPI (latest, 2.0.0 released 2026-07-28):
   - FastMCP is gone, and `MCPServer` is exported from `mcp.server`.
   - `Client` and `StdioServerParameters` are exported from `mcp`.
   - `Client.list_tools`, `Client.call_tool` and `structured_content` exist.
   - `run(transport="streamable-http")` exists.
   The wheel was inspected, not installed or run here.
4. Accurate as written. The figures are made up but labelled: traces, token counts, the ₹0.30 per 1k rate, 150 tokens per tool, and pattern timings and quality. The content doesn't teach features the spec deprecates (Roots, Sampling, Logging).
5. Fixed: in the injection break, "Fix it" reopened the same step, where the guard is not yet visible. Breaks can now set `fix.startStep` (stepper.js). The injection fix opens the first confirmation card (id "guard" in injection.guarded.json). stepper.test.mjs checks that every fix.startStep exists.
6. Marked ready: m3-agent-loop, m3-agent-tools, m3-agent-patterns, m3-practice. Owed to G1: the atlas entries for the M3 breaks. Not run: the OpenAI-compatible llm() calls.
Sign-off: M3 content is accurate for interview use. Signed off 2026-12-12.
