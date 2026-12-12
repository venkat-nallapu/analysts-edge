import test from "node:test";
import assert from "node:assert/strict";
import { parseHash, formatHash, resolveHash, resolveKnobs } from "../src/lib/stepper.js";

const def = {
  id: "m1-query",
  knobs: [
    { id: "query", type: "select", options: [{ value: "q1" }, { value: "q2" }], default: "q1" },
    { id: "topK", type: "range", min: 1, max: 6, default: 3 },
    { id: "grounding", type: "toggle", default: true },
  ],
  steps: [{ id: "a" }, { id: "b" }, { id: "c" }],
  breaks: [{ id: "tiny", setup: { topK: 1 }, startStep: "b" }],
};

test("parseHash and formatHash round-trip", () => {
  const hash = "#m1-query?step=4&topK=1&break=tiny-chunks";
  assert.deepEqual(parseHash(hash), { id: "m1-query", step: 4, break: "tiny-chunks", knobs: { topK: "1" } });
  assert.equal(formatHash(parseHash(hash)), hash);
  const state = { id: "demo", step: 2, break: null, knobs: { query: "a b&c=d" } };
  assert.deepEqual(parseHash(formatHash(state)), state);
  assert.equal(formatHash({ id: "demo" }), "#demo");
});

test("knobs: unknown or out-of-range values fall back to the default", () => {
  const defaults = { query: "q1", topK: 3, grounding: true };
  assert.deepEqual(resolveKnobs(def), defaults);
  assert.deepEqual(resolveKnobs(def, { query: "q9", topK: "99", grounding: "maybe", extra: 1 }), defaults);
  assert.deepEqual(resolveKnobs(def, { topK: "" }), defaults);
  assert.deepEqual(resolveKnobs(def, { topK: "2.5" }), defaults);
  assert.deepEqual(resolveKnobs(def, { query: "q2", topK: "1", grounding: "false" }), { query: "q2", topK: 1, grounding: false });
});

test("a text knob keeps what was typed, up to its length limit", () => {
  const typed = { id: "t", knobs: [{ id: "custom", type: "text", maxLength: 5, default: "" }], steps: [{ id: "a" }] };
  assert.equal(resolveKnobs(typed, { custom: "a&b=c d" }).custom, "a&b=c");
  assert.equal(resolveKnobs(typed).custom, "");
});

test("a step beyond the end clamps to the last step", () => {
  assert.equal(resolveHash(def, "#m1-query?step=99").step, 3);
  assert.equal(resolveHash(def, "#m1-query?step=-2").step, 1);
  assert.equal(resolveHash(def, "#m1-query?step=x").step, 1);
  assert.equal(resolveHash(def, "#m1-query").step, 1);
});

test("a heading anchor or another sim's hash is ignored", () => {
  for (const hash of ["", "#break-it", "#main", "#m1-hybrid?step=2", "#Not a hash"]) {
    assert.equal(resolveHash(def, hash), null, hash);
  }
});

test("a break applies its setup and start step, and the hash can override both", () => {
  assert.deepEqual(resolveHash(def, "#m1-query?break=tiny"),
    { knobs: { query: "q1", topK: 1, grounding: true }, step: 2, break: "tiny" });
  assert.equal(resolveHash(def, "#m1-query?break=tiny&topK=4&step=3").knobs.topK, 4);
  assert.equal(resolveHash(def, "#m1-query?break=nope").break, null);
});
