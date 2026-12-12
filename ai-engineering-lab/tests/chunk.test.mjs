import test from "node:test";
import assert from "node:assert/strict";
import { corpus, lexicon, q } from "./rag-data.mjs";
import { chunk, sentences } from "../src/lib/chunk.js";
import { embed } from "../src/lib/toyembed.js";
import { buildIndex, vectorRanking } from "../src/lib/rag.js";

const settings = [];
for (const size of [80, 200, 400]) {
  for (const overlap of [0, 0.2]) for (const split of ["characters", "sentences"]) settings.push({ size, overlap, split });
}

test("sentences cover the whole text", () => {
  for (const doc of corpus) assert.equal(sentences(doc.text).map(([a, b]) => doc.text.slice(a, b)).join(""), doc.text);
});

test("sizes and overlap are respected, and no text is lost", () => {
  for (const s of settings) {
    for (const doc of corpus) {
      const chunks = chunk(doc.text, s);
      const where = `${doc.id} ${JSON.stringify(s)}`;
      let joined = "", end = 0;
      for (const c of chunks) {
        assert.ok(c.text.trimEnd().length <= s.size, where);
        assert.ok(c.start <= end, `gap in ${where}`);
        assert.ok(end - c.start <= s.size * s.overlap + 1, `overlap too big in ${where}`);
        joined += doc.text.slice(end, c.end);
        end = c.end;
      }
      assert.equal(joined, doc.text, where);
    }
  }
});

test("overlap repeats text", () => {
  const characters = chunk("x".repeat(500), { size: 100, overlap: 0.2, split: "characters" });
  assert.equal(characters[1].start, 80);
});

test("facts are slices of their document, and d01's condition is far from the 14-day rule", () => {
  for (const doc of corpus) {
    for (const fact of doc.facts) assert.ok(fact.end > fact.start && fact.end <= doc.text.length, fact.id);
  }
  const [days, condition] = corpus[0].facts;
  assert.ok(condition.start - days.end >= 90);
  assert.match(corpus[0].text.slice(condition.start, condition.end), /refund/);
});

const holding = (index, fact) => index.filter((c) => c.facts.includes(fact)).map((c) => c.id);

test("at size 80 the 14-day fact and the 500 MB fact are in different chunks", () => {
  const index = buildIndex(corpus, lexicon, { size: 80 });
  const [a] = holding(index, "d01-f1"), [b] = holding(index, "d01-f2");
  assert.ok(a && b && a !== b);
});

test("at size 200 with top-k 3, q1 retrieves both facts", () => {
  const index = buildIndex(corpus, lexicon, { size: 200 });
  const facts = vectorRanking(index, embed(q("q1").text, lexicon)).slice(0, 3).flatMap((c) => c.facts);
  assert.ok(facts.includes("d01-f1") && facts.includes("d01-f2"));
  assert.notEqual(holding(index, "d01-f1")[0], holding(index, "d01-f2")[0], "k=1 must be able to lose the condition");
});
