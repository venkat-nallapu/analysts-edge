// Page 1.1: how documents become a searchable index.
import { h, svg, text, box, page } from "../lib/svg.js";
import { vectorBars, pointMap, paragraph } from "../lib/charts.js";
import { buildIndex, vectorRanking, recall, tokens } from "../lib/rag.js";
import { embed, pca } from "../lib/toyembed.js";

const CORPUS = "rag/corpus.json", LEXICON = "rag/lexicon.json", QUERIES = "rag/queries.json";

const docOf = (data, knobs) => data[CORPUS].find((d) => d.id === knobs.doc);
const chunksOf = (state, knobs) => state.chunks.filter((c) => c.doc === knobs.doc);
const chosen = (state, knobs) => {
  const list = chunksOf(state, knobs);
  return list[Math.min(knobs.chunkNo, list.length) - 1];
};
const topDimensions = (data, vector) => data[LEXICON].dimensions
  .map((name, i) => [name, vector[i]]).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
const short = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/** The chosen document's chunks as bands of text, each with an optional tag row. */
function bands(list, tags) {
  let y = 26;
  const nodes = list.map((c, i) => {
    const [lines, height] = paragraph(c.text, 12, y + 24, { width: 42 });
    const [tagLines, tagHeight] = tags ? paragraph(tags(c), 12, y + 28 + height, { width: 42, attrs: { class: "quiet" } }) : [[], 0];
    const total = height + tagHeight + (tags ? 34 : 30);
    const node = h("g", {},
      box(4, y, 332, total, i % 2 ? "model" : ""),
      text(12, y + 17, `Chunk ${i + 1} · ${c.text.length} characters`, { class: "strong" }),
      lines, tagLines);
    y += total + 8;
    return node;
  });
  return [nodes, y];
}

export default {
  id: "m1-chunking",
  title: "Build the index",
  real: "Chunks here are measured in characters and the embedding has 20 labelled numbers. Real systems count tokens and use hundreds of unlabelled dimensions.",
  data: [CORPUS, LEXICON, QUERIES],
  knobs: [
    { id: "chunkSize", label: "Chunk size (characters)", type: "select", default: 200,
      options: [80, 200, 400].map((n) => ({ value: n, label: String(n) })) },
    { id: "overlap", label: "Overlap", type: "select", default: 0,
      options: [{ value: 0, label: "0%" }, { value: 20, label: "20%" }] },
    { id: "split", label: "Split on", type: "select", default: "sentences",
      options: [{ value: "sentences", label: "Sentences" }, { value: "characters", label: "Characters" }] },
    { id: "doc", label: "Document to open", type: "select", default: "d01",
      options: ["d01 Refund policy", "d02 Data rollover", "d03 International roaming", "d04 Lost phone or SIM",
        "d05 Plan prices (2025)", "d06 Plan prices (2026)", "d07 5G availability", "d08 Error codes", "d09 Family plan",
        "d10 Switching to Tinkerbird", "d11 Staying safe", "d12 Forum: Refund tips"]
        .map((label) => ({ value: label.slice(0, 3), label })) },
    { id: "chunkNo", label: "Chunk to embed", type: "range", min: 1, max: 12, step: 1, default: 1,
      help: "A number past the last chunk picks the last one." },
    { id: "metadata", label: "Keep metadata (date and source)", type: "toggle", default: true },
    { id: "topK", label: "Chunks fetched in the test", type: "select", default: 3,
      options: [1, 3].map((n) => ({ value: n, label: String(n) })) },
  ],
  init: () => ({ flags: [] }),
  steps: [
    {
      id: "documents",
      title: "The documents",
      run: (state, knobs, data) => ({ ...state, docs: data[CORPUS].map((d) => d.id) }),
      view: (state, knobs, data) => svg(4 * 74 + 4, data[CORPUS].map((d, i) => {
        const x = 4 + (i % 3) * 112, y = 4 + Math.floor(i / 3) * 74;
        const [title] = paragraph(short(d.title.replace("Forum: ", ""), 26), x + 7, y + 22, { width: 14, step: 16 });
        return h("g", {}, h("title", {}, d.title), page(x, y, 106, 68, d.id === knobs.doc ? "picked" : ""),
          text(x + 7, y + 18, `${d.id === knobs.doc ? "✓ " : ""}${d.id}`, { class: "strong" }), title);
      })),
      text: (state, knobs, data) => {
        const d = docOf(data, knobs);
        return {
          what: `The help centre has 12 documents. Open now: ${d.title}, updated ${d.updated}. “${d.text}”`,
          how: "A real system first pulls text out of web pages, PDFs and tickets. Change the open document in the settings.",
          why: "The assistant can only answer from what you put in here. A missing page means a missing answer.",
        };
      },
      table: (state, knobs, data) => ({ caption: "The documents", columns: ["Id", "Title", "Updated", "Source", "Words"],
        rows: data[CORPUS].map((d) => [d.id, d.title, d.updated, d.source, String(d.text.split(/\s+/).length)]) }),
      ask: {
        prompt: "At the current chunk size, how many chunks will the 12 documents make?",
        options: (state, knobs, data) => {
          const n = buildIndex(data[CORPUS], data[LEXICON], { size: knobs.chunkSize, overlap: knobs.overlap / 100, split: knobs.split }).length;
          return ["12, one each", String(n), String(n * 4)];
        },
        answer: () => 1,
        reveal: "Each document is longer than one chunk, so most are cut into several.",
      },
    },
    {
      id: "chunks",
      title: "Cut into chunks",
      run: (state, knobs, data) => ({ ...state, chunks: buildIndex(data[CORPUS], data[LEXICON],
        { size: knobs.chunkSize, overlap: knobs.overlap / 100, split: knobs.split }) }),
      view: (state, knobs) => {
        const [nodes, height] = bands(chunksOf(state, knobs));
        return svg(height, text(4, 16, `12 documents → ${state.chunks.length} chunks`, { class: "strong" }), nodes);
      },
      text: (state, knobs, data) => ({
        what: `${docOf(data, knobs).title} became ${chunksOf(state, knobs).length} chunks. All 12 documents became ${state.chunks.length}.`,
        how: knobs.split === "sentences"
          ? `Whole sentences are packed together until the next one would pass ${knobs.chunkSize} characters.`
          : `The text is cut every ${knobs.chunkSize} characters, even in the middle of a word.`,
        why: "Search returns whole chunks. A fact split from its condition can be fetched without it.",
      }),
      table: (state, knobs) => ({ caption: "Chunks of the open document", columns: ["Chunk", "Characters", "Text"],
        rows: chunksOf(state, knobs).map((c) => [c.id, String(c.text.length), c.text]) }),
    },
    {
      id: "metadata",
      title: "Clean and attach metadata",
      run: (state, knobs) => ({ ...state,
        chunks: knobs.metadata ? state.chunks : state.chunks.map((c) => ({ ...c, updated: null, source: null })),
        flags: knobs.metadata ? [] : ["no-dates"] }),
      view: (state, knobs) => {
        const [nodes, height] = bands(chunksOf(state, knobs), (c) => (c.updated
          ? `${c.doc} · ${c.title} · updated ${c.updated} · ${c.source}`
          : `${c.doc} · ${c.title} · ⚠ Problem: no date, no source`));
        return svg(height, text(4, 16, "Each chunk carries tags", { class: "strong" }), nodes);
      },
      text: (state, knobs) => ({
        what: knobs.metadata ? "Every chunk now has a tag row: document id, title, date updated and source."
          : "The date and source were thrown away. Only the id and title are left.",
        how: "Metadata is stored next to the vector. A search can filter on it before or after scoring.",
        why: "Metadata lets you filter out old or untrusted sources later. You cannot filter on what you did not keep.",
      }),
      table: (state, knobs) => ({ caption: "Metadata of the open document's chunks", columns: ["Chunk", "Title", "Updated", "Source"],
        rows: chunksOf(state, knobs).map((c) => [c.id, c.title, c.updated || "missing", c.source || "missing"]) }),
    },
    {
      id: "embed",
      title: "Embed each chunk",
      run: (state, knobs) => ({ ...state, picked: chosen(state, knobs).id }),
      view: (state, knobs, data) => vectorBars(data[LEXICON].dimensions, chosen(state, knobs).vector),
      text: (state, knobs, data) => {
        const c = chosen(state, knobs);
        const top = topDimensions(data, c.vector).slice(0, 3).map(([n]) => n);
        return {
          what: `Chunk ${c.id} as 20 numbers. ${top.length ? `Its strongest ideas are ${top.join(", ")}.` : "It matched none of the 20 ideas."} The text: “${c.text}”`,
          how: "Words are looked up in a small word list. Their weights are added up and scaled to length 1.",
          why: "Chunks and questions become points in the same space, so closeness can be measured.",
        };
      },
      table: (state, knobs, data) => ({ caption: `Vector for chunk ${chosen(state, knobs).id}`, columns: ["Idea", "Weight"],
        rows: data[LEXICON].dimensions.map((n, i) => [n, chosen(state, knobs).vector[i].toFixed(2)]) }),
    },
    {
      id: "store",
      title: "Store in a vector index",
      run: (state) => {
        const map = pca(state.chunks.map((c) => c.vector));
        return { ...state, points: state.chunks.map((c) => map.project(c.vector)) };
      },
      view: (state, knobs) => pointMap(state.chunks.map((c, i) => ({
        x: state.points[i][0], y: state.points[i][1], label: String(Number(c.doc.slice(1))),
        picked: c.doc === knobs.doc, title: `${c.id} ${c.title}: ${c.text}`,
      }))),
      text: (state, knobs) => ({
        what: `Each circle is one chunk, numbered by its document. Chunks of ${knobs.doc} are highlighted. Hover a circle to read it, or use the table.`,
        how: "The 20 numbers are squashed to 2 so they can be drawn. Real stores such as FAISS, pgvector or Qdrant use approximate nearest-neighbour indexes, for example HNSW, to stay fast with millions of chunks.",
        why: "Chunks that mean similar things sit close together. That is what search uses.",
      }),
      table: (state) => ({ caption: "Everything in the index", columns: ["Chunk", "Document", "Text"],
        rows: state.chunks.map((c) => [c.id, c.title, c.text]) }),
    },
    {
      id: "summary",
      title: "Summary and a test question",
      run: (state, knobs, data) => {
        const query = data[QUERIES][0];
        const top = vectorRanking(state.chunks, embed(query.text, data[LEXICON])).slice(0, knobs.topK);
        const facts = data[CORPUS].flatMap((d) => d.facts);
        const needed = query.expected.facts.map((id) => facts.find((f) => f.id === id));
        const useful = top.flatMap((c) => c.facts).filter((id) => query.expected.facts.includes(id));
        const share = [...new Set(useful)].reduce((s, id) => s + needed.find((f) => f.id === id).end - needed.find((f) => f.id === id).start, 0)
          / top.reduce((s, c) => s + c.text.length, 0);
        const found = recall(top, query.expected.facts);
        const flags = [...state.flags];
        if (found < 1) flags.push("incomplete");
        if (top.length === 1 && top[0].text.length > 200) flags.push("crowded");
        return { ...state, test: { question: query.text, top, found, share }, flags };
      },
      view: (state) => {
        const { test, flags } = state;
        const [question, qh] = paragraph(`Test: “${test.question}”`, 4, 24, { width: 42, attrs: { class: "strong" } });
        let y = 32 + qh;
        const rows = test.top.map((c) => {
          const has = c.facts.filter((f) => f.startsWith("d01-f") && f !== "d01-f3");
          const [lines, height] = paragraph(c.text, 12, y + 22, { width: 42 });
          const node = h("g", {}, box(4, y, 332, height + 28, has.length ? "picked" : ""),
            text(12, y + 17, `${has.length ? "✓ " : ""}${c.id}: ${has.length} of the 2 needed facts`, { class: "strong" }), lines);
          y += height + 36;
          return node;
        });
        const problem = flags.includes("incomplete") ? "⚠ Problem: a needed fact is missing"
          : flags.includes("crowded") ? "⚠ Problem: one long chunk takes the whole place" : "Both facts were fetched";
        return svg(y + 24, text(4, 16, `Index built: ${state.chunks.length} chunks, 20 numbers each`, { class: "strong" }),
          question, rows, text(4, y + 14, problem, flags.length ? { class: "problem" } : {}));
      },
      text: (state) => ({
        what: `You built an index: ${state.chunks.length} chunks, 20 numbers each. The test question fetched ${state.test.top.length} of them and found ${Math.round(state.test.found * 100)}% of the needed facts.`,
        how: `About ${state.test.top.reduce((s, c) => s + tokens(c.text), 0)} tokens would be pasted into the prompt. ${Math.round(state.test.share * 100)}% of that text is the needed facts.`,
        why: "Test chunking with real questions. The next page follows one question all the way to an answer.",
      }),
      table: (state) => ({ caption: "Chunks fetched for the test question", columns: ["Rank", "Chunk", "Score", "Text"],
        rows: state.test.top.map((c) => [String(c.rank), c.id, c.score.toFixed(2), c.text]) }),
    },
  ],
  breaks: [
    {
      id: "tiny-chunks",
      title: "Chunks that are too small",
      setup: { chunkSize: 80 },
      startStep: "summary",
      predict: { prompt: "With 80-character chunks, what will “Can I get my money back?” miss?",
        options: ["Nothing", "The 500 MB condition", "The 14-day rule"], answer: 1 },
      symptom: "The 14-day rule is fetched, but the 500 MB condition is not.",
      cause: "The condition was cut into its own small chunk, which did not make the top 3.",
      detect: "Test questions whose answers have a condition. Measure context recall.",
      fix: { setup: { chunkSize: 200 }, text: "Use bigger chunks, add overlap, or split where ideas end." },
      atlas: "rag-chunk-too-small",
    },
    {
      id: "huge-chunks",
      title: "Chunks that are too big",
      setup: { chunkSize: 400, topK: 1 },
      startStep: "summary",
      predict: { prompt: "With 400-character chunks and only 1 chunk fetched, what happens?",
        options: ["The one chunk fills the context with mostly unneeded text", "The search fails", "More documents get in"], answer: 0 },
      symptom: "One long chunk goes in. Most of it does not help, and no other page can get in.",
      cause: "A big chunk mixes several ideas, and a small top-k leaves room for only one.",
      detect: "Look at how much of the retrieved text the answer actually used.",
      fix: { setup: { chunkSize: 200, topK: 3 }, text: "Use smaller chunks and fetch a few of them." },
      atlas: "rag-chunk-too-large",
    },
    {
      id: "no-metadata",
      title: "Metadata thrown away",
      setup: { metadata: false, doc: "d05" },
      startStep: "metadata",
      predict: { prompt: "The help centre has 2025 and 2026 price lists. Without dates, what can the system not do?",
        options: ["Embed the chunks", "Filter out the old price list", "Split the text"], answer: 1 },
      symptom: "Old and new price chunks look equally current.",
      cause: "The date and source were dropped when the chunks were made.",
      detect: "Inspect stored records. Every chunk should carry a date and a source.",
      fix: { setup: { metadata: true }, text: "Keep metadata. The next page shows the stale-price problem it prevents." },
      atlas: "rag-missing-metadata",
    },
  ],
};
