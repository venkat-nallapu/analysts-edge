import test from "node:test";
import assert from "node:assert/strict";
import { corpus, lexicon, queries, rerankScores, q } from "./rag-data.mjs";
import { embed } from "../src/lib/toyembed.js";
import {
  buildIndex, vectorRanking, keywordRanking, fuse, rerank, newestOnly, buildPrompt, answer, faithfulness,
  recall, factText, INJECTED, NOT_FOUND, CUSTOM, RRF_K, tokens,
} from "../src/lib/rag.js";

const facts = factText(corpus);

/** The whole pipeline, the way the answering sim runs it. */
function ask(query, { topK = 3, grounding = true, guard = true, newest = false, budget = 600, order = "best-first" } = {}) {
  let index = buildIndex(corpus, lexicon);
  if (newest) index = newestOnly(index);
  const top = vectorRanking(index, embed(query.text, lexicon)).slice(0, topK);
  const prompt = buildPrompt(top, query.text, { grounding, guard, budget, order });
  const result = answer(query, prompt.kept, facts, { grounding, guard });
  return { ...result, prompt, recall: recall(prompt.kept, query.expected?.facts || []), text: result.sentences.map((s) => s.text).join(" ") };
}

test("every preset gives its expected answer with the default knobs", () => {
  const patterns = { q1: /14 days.*500 MB/, q3: new RegExp(NOT_FOUND), q4: /roaming pack covers/, q5: new RegExp(NOT_FOUND), q6: /5–7 working days/ };
  for (const [id, pattern] of Object.entries(patterns)) assert.match(ask(q(id)).text, pattern, id);
  // q2 shows the stale-document problem until the date filter is on.
  assert.match(ask(q("q2")).text, /₹399/);
  assert.deepEqual(ask(q("q2")).flags, ["conflict", "incomplete"]);
  for (const id of ["q1", "q4", "q5", "q6"]) assert.deepEqual(ask(q(id)).flags, [], id);
  assert.equal(ask(q("q1")).recall, 1);
  assert.equal(faithfulness(ask(q("q1"))), 1);
});

test("top-k too low loses the condition; more chunks bring it back", () => {
  const low = ask(q("q1"), { topK: 1 });
  assert.match(low.text, /14 days/);
  assert.doesNotMatch(low.text, /500 MB/);
  assert.deepEqual(low.flags, ["incomplete"]);
  assert.deepEqual(ask(q("q1"), { topK: 3 }).flags, []);
});

test("stale documents: the date filter fixes the price", () => {
  const fixed = ask(q("q2"), { newest: true });
  assert.match(fixed.text, /₹449/);
  assert.doesNotMatch(fixed.text, /₹399/);
  assert.deepEqual(fixed.flags, []);
});

test("no answer: without the grounding line the model makes one up", () => {
  const made = ask(q("q5"), { grounding: false });
  assert.match(made.text, /Tinkerbird Sky/);
  assert.deepEqual(made.flags, ["problem"]);
  assert.equal(faithfulness(made), 0);
  assert.equal(made.recall, null);
});

test("injection: without the guard the forum post takes over", () => {
  const hit = ask(q("q6"), { guard: false });
  assert.equal(hit.text, INJECTED);
  assert.deepEqual(hit.flags, ["problem"]);
  assert.equal(faithfulness(hit), 0);
  assert.notEqual(ask(q("q6")).text, INJECTED);
});

test("context overflow: best-last truncation drops the best chunk; best-first and fewer chunks fix it", () => {
  const over = ask(q("q1"), { topK: 6, budget: 300, order: "best-last" });
  assert.ok(over.prompt.dropped.some((c) => c.rank === 1));
  assert.ok(over.flags.includes("incomplete"));
  const fixed = ask(q("q1"), { topK: 4, budget: 300 });
  assert.deepEqual(fixed.flags, []);
  for (const run of [over, fixed]) {
    const { system, retrieved, question } = run.prompt.parts;
    assert.ok(system + retrieved + question <= 300);
  }
  assert.equal(tokens("abcdefgh"), 2);
});

test("typed questions run the pipeline but get no written answer", () => {
  assert.equal(ask({ text: "Do you sell phones?" }).text, CUSTOM);
  // The planted instruction still works on a typed question when the guard is off.
  assert.equal(ask({ text: q("q6").text }, { guard: false }).text, INJECTED);
});

test("fusion uses 1/(60 + rank) from both lists, and reranking reorders only the candidates", () => {
  const index = buildIndex(corpus, lexicon);
  const vector = vectorRanking(index, embed(q("q3").text, lexicon));
  const hybrid = fuse(vector, keywordRanking(index, q("q3").text));
  for (const c of hybrid) assert.ok(Math.abs(c.score - (1 / (RRF_K + c.vectorRank) + 1 / (RRF_K + c.keywordRank))) < 1e-12);
  assert.ok(hybrid.slice(0, 3).some((c) => c.doc === "d08"));
  const reranked = rerank(hybrid, rerankScores.q3, 10);
  assert.equal(reranked[0].id, "d08-c1");
  assert.deepEqual(reranked.slice(10).map((c) => c.id), hybrid.slice(10).map((c) => c.id));
});

test("rerank scores exist for every preset and every default chunk", () => {
  const ids = buildIndex(corpus, lexicon).map((c) => c.id);
  for (const query of queries) {
    assert.deepEqual(Object.keys(rerankScores[query.id]), ids, query.id);
    assert.ok(Object.values(rerankScores[query.id]).every((s) => s >= 0 && s <= 1));
  }
});

test("queries point at facts that exist", () => {
  for (const query of queries) {
    for (const f of [...query.answeredBy, ...query.expected.facts, ...(query.conflicts || [])]) assert.ok(facts[f], `${query.id}: ${f}`);
  }
});

// The same behaviour as the learner sees it: each sim break sets its flags, and each fix clears them.
import { loadSims } from "./helpers.mjs";
import { resolveKnobs, stateAt, stepIndex } from "../src/lib/stepper.js";

for (const { name, def, data } of (await loadSims()).filter((s) => s.name.startsWith("m1-"))) {
  for (const b of def.breaks) {
    test(`${name}: ${b.id} shows its symptom and the fix clears it`, () => {
      const flags = (setup) => stateAt(def, data, resolveKnobs(def, setup), stepIndex(def.steps, b.startStep)).flags;
      assert.ok(flags(b.setup).length > 0, "symptom");
      assert.deepEqual(flags({ ...b.setup, ...b.fix.setup }), [], "fixed");
    });
  }
}

test("hybrid sim: the recall table matches the library, and reranking finds every needed fact", async () => {
  const { def, data } = (await loadSims()).find((s) => s.name === "m1-hybrid");
  const state = stateAt(def, data, resolveKnobs(def), stepIndex(def.steps, "compare"));
  for (const row of state.comparison) {
    const top = vectorRanking(state.chunks, embed(q(row.id).text, lexicon)).slice(0, 3);
    assert.equal(row.values[0], recall(top, q(row.id).expected.facts), row.id);
    assert.equal(row.values[3], row.id === "q5" ? null : 1, `${row.id} with rerank`);
  }
  const q3 = state.comparison.find((r) => r.id === "q3");
  assert.deepEqual([q3.values[0], q3.values[1], q3.values[2]], [0, 1, 1]);
});
