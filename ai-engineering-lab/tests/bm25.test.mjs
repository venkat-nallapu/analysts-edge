import test from "node:test";
import assert from "node:assert/strict";
import { corpus, lexicon, queries, q } from "./rag-data.mjs";
import { bm25, terms, STOP_WORDS } from "../src/lib/bm25.js";
import { buildIndex, keywordRanking } from "../src/lib/rag.js";

const index = buildIndex(corpus, lexicon);

test("terms: lowercase, codes kept whole, stop words dropped", () => {
  assert.equal(STOP_WORDS.size, 30);
  assert.deepEqual(terms("What is the code E-4012?"), ["code", "e-4012"]);
});

test("q3: keyword search ranks the error-code chunk first", () => {
  const first = keywordRanking(index, q("q3").text)[0];
  assert.equal(first.doc, "d08");
  assert.ok(first.facts.includes("d08-f1"));
});

test("scores are finite and zero when nothing matches", () => {
  for (const query of queries) assert.ok(bm25(query.text, index.map((c) => c.text)).every((s) => Number.isFinite(s) && s >= 0));
  assert.deepEqual(bm25("zzz", ["a b", ""]), [0, 0]);
  assert.deepEqual(bm25("phone", []), []);
});
