import test from "node:test";
import assert from "node:assert/strict";
import { loadSims, readJson, exists } from "./helpers.mjs";
import { resolveKnobs, stateAt, stepIndex, stepsOf } from "../src/lib/stepper.js";
import { rng } from "../src/lib/rng.js";

const sims = await loadSims();

function freeze(value) {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}

test("there is at least one sim", () => assert.ok(sims.length > 0));

for (const { name, def, data } of sims) {
  test(`${name}: shape`, () => {
    assert.equal(def.id, name);
    assert.ok(def.title && def.real);
    const defaults = resolveKnobs(def);
    const steps = stepsOf(def, data, defaults);
    assert.ok(steps.length > 0);
    assert.equal(new Set(steps.map((s) => s.id)).size, steps.length, "step ids are unique");
    for (const knob of def.knobs || []) assert.ok(!["step", "break"].includes(knob.id), "knob id is reserved");
    const knobs = resolveKnobs(def);
    steps.forEach((step, i) => {
      assert.equal(typeof step.table, "function", `${step.id} has table()`);
      const words = step.text(stateAt(def, data, knobs, i), knobs, data);
      for (const key of ["what", "how", "why"]) assert.equal(typeof words[key], "string", `${step.id}.${key}`);
    });
  });

  test(`${name}: run is pure`, () => {
    const knobs = freeze(resolveKnobs(def));
    let state = freeze(def.init(data, knobs));
    assert.deepEqual(def.init(data, knobs), state);
    for (const step of stepsOf(def, data, knobs)) {
      const once = step.run(state, knobs, data);
      assert.deepEqual(step.run(state, knobs, data), once, step.id);
      state = freeze(once);
    }
  });

  test(`${name}: breaks and code tabs point at real things`, () => {
    const ids = new Set((def.knobs || []).map((k) => k.id));
    for (const b of def.breaks || []) {
      for (const key of Object.keys({ ...b.setup, ...b.fix.setup })) assert.ok(ids.has(key), `${b.id}: knob ${key}`);
      const setup = { ...b.setup, ...b.fix.setup };
      for (const [key, value] of Object.entries(setup)) assert.equal(resolveKnobs(def, setup)[key], value, `${b.id}: ${key} is a legal value`);
      for (const at of [resolveKnobs(def, b.setup), resolveKnobs(def, setup)]) {
        assert.ok(stepIndex(stepsOf(def, data, at), b.startStep) >= 0, `${b.id}: startStep ${b.startStep}`);
      }
      if (b.fix.startStep) {
        assert.ok(stepIndex(stepsOf(def, data, resolveKnobs(def, setup)), b.fix.startStep) >= 0, `${b.id}: fix.startStep ${b.fix.startStep}`);
      }
    }
    if (exists(`data/code/${name}.json`)) {
      // With stepsFor, look through every break's run as well as the default one.
      const runs = [{}, ...(def.breaks || []).map((b) => b.setup)].flatMap((setup) => stepsOf(def, data, resolveKnobs(def, setup)));
      for (const key of Object.keys(readJson(`data/code/${name}.json`))) assert.ok(runs.some((s) => (s.code || s.id) === key), `code tab ${key}`);
    }
  });
}

test("stateAt memoises and keeps only the last 50", () => {
  let runs = 0;
  const def = {
    init: () => ({ n: 0 }),
    steps: [{ run: (s, k) => { runs++; return { n: s.n + k.x }; } }, { run: (s) => { runs++; return { n: s.n * 2 }; } }],
  };
  const data = {};
  assert.equal(stateAt(def, data, { x: 3 }, 1).n, 6);
  stateAt(def, data, { x: 3 }, 1);
  stateAt(def, data, { x: 3 }, 0);
  assert.equal(runs, 2);
  for (let x = 100; x < 160; x++) stateAt(def, data, { x }, 0);
  stateAt(def, data, { x: 3 }, 0);
  assert.equal(runs, 63, "the oldest entry was dropped and recomputed");
});

test("changing a knob recomputes from the start", () => {
  const { def, data } = sims.find((s) => s.name === "demo");
  const on = stateAt(def, data, resolveKnobs(def), 2).top;
  const off = stateAt(def, data, resolveKnobs(def, { ignoreSmall: false, topK: 1 }), 2).top;
  assert.equal(off.length, 1);
  assert.notDeepEqual(on, off);
});

test("rng: the same seed gives the same numbers", () => {
  const a = rng(7), b = rng(7);
  const first = [a(), a(), a()];
  assert.deepEqual([b(), b(), b()], first);
  assert.ok(first.every((n) => n >= 0 && n < 1));
  assert.notDeepEqual(first, [rng(8)(), 0, 0]);
});
