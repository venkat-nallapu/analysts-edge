import test from "node:test";
import assert from "node:assert/strict";
import { corpus, lexicon, queries, q } from "./rag-data.mjs";
import { embed, cosine, isZero, pca } from "../src/lib/toyembed.js";
import { buildIndex, vectorRanking } from "../src/lib/rag.js";

const index = buildIndex(corpus, lexicon);
const top = (id, k) => vectorRanking(index, embed(q(id).text, lexicon)).slice(0, k).map((c) => c.doc);

test("the lexicon uses the 20 dimensions and no error codes", () => {
  assert.equal(lexicon.dimensions.length, 20);
  for (const [word, weights] of Object.entries(lexicon.words)) {
    assert.ok(!/e-\d/.test(word), word);
    for (const name of Object.keys(weights)) assert.ok(lexicon.dimensions.includes(name), `${word}: ${name}`);
  }
});

test("vectors are unit length or all zero", () => {
  for (const text of [...queries.map((x) => x.text), ...index.map((c) => c.text), "zzz", ""]) {
    const vector = embed(text, lexicon);
    assert.equal(vector.length, 20);
    if (!isZero(vector)) assert.ok(Math.abs(Math.hypot(...vector) - 1) < 1e-9, text);
  }
});

test("phrases are matched before single words", () => {
  const phrase = embed("money back", lexicon);
  assert.ok(phrase[lexicon.dimensions.indexOf("refund")] > 0);
});

test("preset questions find the right documents by meaning", () => {
  assert.equal(top("q1", 1)[0], "d01");
  assert.equal(top("q4", 1)[0], "d03");
});

test("q3: vector search picks the lost-phone page and misses the error code", () => {
  assert.ok(!/error/i.test(q("q3").text), "q3 must not contain 'error'");
  assert.equal(top("q3", 1)[0], "d04");
  assert.ok(!top("q3", 5).includes("d08"));
});

test("a zero vector has cosine 0, not NaN, and keeps document order", () => {
  const zero = embed("E-4012?", lexicon);
  assert.ok(isZero(zero));
  assert.equal(cosine(zero, index[0].vector), 0);
  assert.deepEqual(vectorRanking(index, zero).slice(0, 3).map((c) => c.id), index.slice(0, 3).map((c) => c.id));
});

test("embed and pca are pure and stable", () => {
  assert.deepEqual(embed(q("q1").text, lexicon), embed(q("q1").text, lexicon));
  const vectors = index.map((c) => c.vector);
  const once = pca(vectors).project(vectors[0]);
  assert.deepEqual(pca(vectors).project(vectors[0]), once);
  assert.ok(once.every(Number.isFinite));
});
