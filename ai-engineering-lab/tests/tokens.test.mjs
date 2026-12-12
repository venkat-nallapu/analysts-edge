import { test } from "node:test";
import assert from "node:assert/strict";
import { tokenize, VOCAB } from "../src/lib/tokens.js";

const pieces = (text) => tokenize(text).map((t) => t.text);

test("about 300 vocabulary entries, none repeated", () => {
  assert.ok(VOCAB.length >= 280 && VOCAB.length <= 450, String(VOCAB.length));
  assert.equal(new Set(VOCAB).size, VOCAB.length);
});

test("takes the longest vocabulary piece first", () => {
  assert.deepEqual(pieces("unbelievably"), ["un", "believ", "ably"]);
  assert.deepEqual(pieces("Refunds"), ["Refund", "s"]);
});

test("unknown text falls back to single characters", () => {
  assert.deepEqual(pieces("zxq"), ["z", "x", "q"]);
  assert.deepEqual(tokenize("z").map((t) => t.kind), ["char"]);
});

test("each non-ASCII character counts as two tokens", () => {
  assert.equal(tokenize("म").length, 2);
  assert.equal(tokenize("5–7").length, 4);
  const hindi = "मेरा रिचार्ज नहीं हुआ";
  assert.equal(tokenize(hindi).length, 2 * [...hindi.replace(/ /g, "")].length);
});

test("pieces join back into the text, and ids are stable", () => {
  for (const text of ["Refunds take 5–7 working days.", "  two  spaces ", "मेरा रिचार्ज", ""]) {
    assert.equal(pieces(text).join(""), text);
  }
  assert.deepEqual(tokenize("plan plan").map((t) => t.id), [tokenize("plan")[0].id, tokenize("plan")[0].id]);
});
