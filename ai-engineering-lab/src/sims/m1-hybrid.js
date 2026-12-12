// Page 1.3: keyword search, fusion and reranking.
import { h, svg, text, box } from "../lib/svg.js";
import { paragraph } from "../lib/charts.js";
import { buildIndex, vectorRanking, keywordRanking, fuse, rerank, recall, RRF_K } from "../lib/rag.js";
import { embed } from "../lib/toyembed.js";

const CORPUS = "rag/corpus.json", LEXICON = "rag/lexicon.json", QUERIES = "rag/queries.json", RERANK = "rag/rerank.json";
const METHODS = ["Vector", "Keyword", "Hybrid", "+ Rerank"];

/** Every ranking for one question. `scores` is missing for typed questions. */
function rankings(chunks, query, data, candidates) {
  const vector = vectorRanking(chunks, embed(query.text, data[LEXICON]));
  const keyword = keywordRanking(chunks, query.text);
  const hybrid = fuse(vector, keyword);
  const scores = data[RERANK][query.id];
  return { vector, keyword, hybrid, reranked: scores ? rerank(hybrid, scores, candidates) : hybrid };
}

function compare(state, data, knobs) {
  return data[QUERIES].map((q) => {
    const all = rankings(state.chunks, q, data, knobs.candidates);
    return { id: q.id, text: q.text,
      values: [all.vector, all.keyword, all.hybrid, all.reranked].map((list) => recall(list.slice(0, 3), q.expected.facts)) };
  });
}

const percent = (n) => (n === null ? "—" : `${Math.round(n * 100)}%`);
const latency = (n) => `${n * 3}–${n * 8} ms`;

function rows(list, count, value, top = 24) {
  return list.slice(0, count).map((c, i) => {
    const y = top + i * 42;
    const good = i < 3;
    return h("g", {}, h("title", {}, c.text),
      box(4, y, 332, 36, good ? "picked" : ""),
      text(12, y + 15, `${good ? "✓ " : ""}${i + 1}. ${c.id} ${c.title.slice(0, 22)}`, { class: "strong" }),
      text(328, y + 15, value(c), { "text-anchor": "end" }),
      text(12, y + 31, c.text.length > 44 ? `${c.text.slice(0, 43)}…` : c.text, { class: "quiet" }));
  });
}

const list = (heading, ranked, value, count = 6) =>
  svg(count * 42 + 28, text(4, 16, heading, { class: "strong" }), rows(ranked, count, value));

const listTable = (caption, ranked, value, column) => ({ caption, columns: ["Rank", "Chunk", column, "Text"],
  rows: ranked.slice(0, 10).map((c, i) => [String(i + 1), c.id, value(c), c.text]) });

const two = (c) => c.score.toFixed(2);
const four = (c) => c.score.toFixed(4);

export default {
  id: "m1-hybrid",
  title: "Hybrid search and reranking",
  real: "Keyword scores are real BM25 over these 33 chunks. Reranker scores are made up in advance for the preset questions, and the delay figures are rough illustrations.",
  data: [CORPUS, LEXICON, QUERIES, RERANK],
  knobs: [
    { id: "query", label: "Question", type: "select", default: "q3", options: [
      { value: "q1", label: "Money back for the wrong plan?" }, { value: "q2", label: "How much is the Plus plan?" },
      { value: "q3", label: "My phone shows E-4012" }, { value: "q4", label: "Can I use my phone in Dubai?" },
      { value: "q5", label: "Satellite internet?" }, { value: "q6", label: "How long do refunds take?" },
      { value: "custom", label: "Type your own" }] },
    { id: "custom", label: "Your own question", type: "text", default: "", maxLength: 120,
      help: "Used when Question is set to “Type your own”." },
    { id: "mode", label: "Retrieval mode", type: "select", default: "hybrid", options: [
      { value: "vector", label: "Vector only" }, { value: "keyword", label: "Keyword only" }, { value: "hybrid", label: "Hybrid" }] },
    { id: "rerank", label: "Rerank the results", type: "toggle", default: true },
    { id: "candidates", label: "Chunks sent to the reranker", type: "select", default: 10,
      options: [10, 20, 50].map((n) => ({ value: n, label: String(n) })) },
  ],
  init: (data, knobs) => ({
    query: data[QUERIES].find((q) => q.id === knobs.query)
      || { text: knobs.custom.trim() || "(type your own question in the settings)", expected: { facts: [] } },
    chunks: buildIndex(data[CORPUS], data[LEXICON]),
    flags: [],
  }),
  steps: [
    {
      id: "vector",
      title: "Vector search",
      run: (state, knobs, data) => ({ ...state, vector: vectorRanking(state.chunks, embed(state.query.text, data[LEXICON])) }),
      view: (state) => list("Ranked by meaning (cosine)", state.vector, two),
      text: (state) => ({
        what: `For “${state.query.text}”, meaning search puts ${state.vector[0].id} (${state.vector[0].title}) first.`,
        how: "The question and each chunk become vectors. Chunks are sorted by cosine similarity.",
        why: "It finds the same idea in different words, but a code like E-4012 carries no meaning for it.",
      }),
      table: (state) => listTable("Vector search, top 10", state.vector, two, "Cosine"),
    },
    {
      id: "keyword",
      title: "Keyword search (BM25)",
      run: (state) => ({ ...state, keyword: keywordRanking(state.chunks, state.query.text) }),
      view: (state) => list("Ranked by shared words (BM25)", state.keyword, two),
      text: (state) => {
        const best = state.keyword[0];
        return {
          what: best.score ? `Keyword search puts ${best.id} (${best.title}) first.` : "No chunk shares a useful word with the question.",
          how: "BM25 counts shared words. Rare words count for more, and long chunks are adjusted.",
          why: "Exact codes, names and part numbers are where keyword search beats embeddings.",
        };
      },
      table: (state) => listTable("Keyword search, top 10", state.keyword, two, "BM25"),
    },
    {
      id: "fuse",
      title: "Fuse with reciprocal rank fusion",
      run: (state) => ({ ...state, hybrid: fuse(state.vector, state.keyword) }),
      view: (state) => {
        const best = state.hybrid[0];
        return svg(6 * 42 + 70,
          text(4, 16, `score = 1/(${RRF_K} + vector rank) + 1/(${RRF_K} + keyword rank)`),
          text(4, 36, `${best.id}: 1/(${RRF_K}+${best.vectorRank}) + 1/(${RRF_K}+${best.keywordRank}) = ${four(best)}`, { class: "strong" }),
          text(4, 58, "v = vector rank, k = keyword rank", { class: "quiet" }),
          rows(state.hybrid, 6, (c) => `v${c.vectorRank} k${c.keywordRank}`, 66));
      },
      text: (state, knobs) => ({
        what: `Fusion puts ${state.hybrid[0].id} first.` + (knobs.mode === "hybrid" ? "" : ` The mode is set to ${knobs.mode} only, so this list is not used.`),
        how: "Only positions are used, so the two score scales never need to match.",
        why: "A chunk ranked well by either search rises. It is cheap and needs no training.",
      }),
      table: (state) => ({ caption: "Fused ranking, top 6", columns: ["Chunk", "Vector rank", "Keyword rank", "RRF score"],
        rows: state.hybrid.slice(0, 6).map((c) => [c.id, String(c.vectorRank), String(c.keywordRank), four(c)]) }),
    },
    {
      id: "rerank",
      title: "Rerank the top results",
      run: (state, knobs, data) => {
        const chosen = state[knobs.mode];
        const scores = data[RERANK][state.query.id];
        const active = knobs.rerank && Boolean(scores);
        const final = active ? rerank(chosen, scores, knobs.candidates) : chosen.map((c, i) => ({ ...c, before: i + 1, rank: i + 1 }));
        const flags = [];
        if (recall(final.slice(0, 3), state.query.expected.facts) < 1 && state.query.expected.facts.length) flags.push("miss");
        if (active && knobs.candidates >= 50) flags.push("slow");
        return { ...state, final, active, flags };
      },
      view: (state, knobs) => {
        const move = (c) => (!state.active ? "" : c.before === c.rank ? "• same" : c.before > c.rank ? `↑ from ${c.before}` : `↓ from ${c.before}`);
        const notes = [];
        if (state.flags.includes("miss")) notes.push("⚠ Problem: a needed fact is not in the top 3");
        if (state.flags.includes("slow")) notes.push(`⚠ Problem: reranking adds about ${latency(knobs.candidates)}`);
        return svg(6 * 42 + 30 + notes.length * 20,
          text(4, 16, state.active ? "After reranking (✓ = top 3)" : "Not reranked (✓ = top 3)", { class: "strong" }),
          rows(state.final, 6, move),
          notes.map((n, i) => text(4, 6 * 42 + 44 + i * 20, n, { class: "problem" })));
      },
      text: (state, knobs) => ({
        what: state.active
          ? `The reranker read the question with each of the top ${knobs.candidates} chunks and reordered them. ${state.final[0].id} is now first.`
          : knobs.rerank ? "Reranker scores are prepared only for the preset questions, so this list is unchanged."
            : "Reranking is off, so the list is unchanged.",
        how: "A cross-encoder reads the question and one chunk together. That is slower but more accurate than comparing two separate vectors." +
          (state.active ? ` Rough extra delay for ${knobs.candidates} chunks: ${latency(knobs.candidates)}.` : ""),
        why: "Retrieve many cheaply, then spend care on a few. Only the top 3 reach the prompt here.",
      }),
      table: (state) => ({ caption: "Final ranking, top 6", columns: ["Rank", "Chunk", "Rank before", "Rerank score"],
        rows: state.final.slice(0, 6).map((c) => [String(c.rank), c.id, String(c.before), state.active && c.rerankScore !== undefined ? c.rerankScore.toFixed(2) : "not reranked"]) }),
    },
    {
      id: "compare",
      title: "Compare the methods",
      run: (state, knobs, data) => ({ ...state, comparison: compare(state, data, knobs) }),
      view: (state) => {
        const x = (i) => 96 + i * 66;
        const average = METHODS.map((_, i) => {
          const values = state.comparison.map((r) => r.values[i]).filter((v) => v !== null);
          return values.reduce((s, v) => s + v, 0) / values.length;
        });
        const line = (y, label, values, strong) => h("g", {},
          h("line", { x1: 4, y1: y + 8, x2: 336, y2: y + 8, class: "grid" }),
          text(4, y, label, strong ? { class: "strong" } : {}),
          values.map((v, i) => text(x(i), y, percent(v), { "text-anchor": "middle", class: strong ? "strong" : "" })));
        const [note] = paragraph("Share of the needed facts found in the top 3.", 4, 212, { width: 46, attrs: { class: "quiet" } });
        return svg(250,
          METHODS.map((m, i) => text(x(i), 16, m, { "text-anchor": "middle", class: "strong" })),
          state.comparison.map((r, i) => line(44 + i * 24, `${r.id === state.query.id ? "✓ " : ""}${r.id}`, r.values)),
          line(196, "Mean", average, true), note);
      },
      text: () => ({
        what: "Recall at 3 for each method on the six preset questions. q5 has no right answer, so it shows a dash.",
        how: "For each question, count how many of the needed facts are in the top 3 chunks.",
        why: "Measure before you choose. Hybrid search helps some questions and can hurt others.",
      }),
      table: (state) => ({ caption: "Recall at 3", columns: ["Question", ...METHODS],
        rows: state.comparison.map((r) => [r.text, ...r.values.map(percent)]) }),
    },
  ],
  breaks: [
    {
      id: "exact-codes",
      title: "Vector search misses an exact code",
      setup: { query: "q3", mode: "vector", rerank: false },
      startStep: "rerank",
      predict: { prompt: "A customer types “My phone shows E-4012”. What does meaning search fetch?",
        options: ["The error-code page", "The lost-phone page", "Nothing"], answer: 1 },
      symptom: "The lost-phone page comes first. The error-code page is not in the top 3.",
      cause: "The code E-4012 has no meaning to the embedding; only the word “phone” does.",
      detect: "Add test questions with codes, product names and ids.",
      fix: { setup: { mode: "hybrid" }, text: "Add keyword search and fuse the two lists." },
      atlas: "rag-exact-terms",
    },
    {
      id: "reranker-latency",
      title: "The reranker is too slow",
      setup: { rerank: true, candidates: 50 },
      startStep: "rerank",
      predict: { prompt: "The reranker reads each chunk with the question. What happens if you send it 50?",
        options: ["No change in delay", "Delay grows with the number of chunks", "Search gets faster"], answer: 1 },
      symptom: "Every answer waits longer, by roughly 150–400 ms (an illustrative figure).",
      cause: "A cross-encoder runs once for every question and chunk pair.",
      detect: "Time each step in your traces and watch p95 latency.",
      fix: { setup: { candidates: 20 }, text: "Rerank only the top 20." },
      atlas: "rag-reranker-latency",
    },
  ],
};
