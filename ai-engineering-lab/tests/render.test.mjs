// Renders every step of every sim, under the defaults, every break and every fix.
import test from "node:test";
import assert from "node:assert/strict";
import { loadSims } from "./helpers.mjs";
import { resolveKnobs, stateAt, stepsOf } from "../src/lib/stepper.js";
import { tableNode } from "../src/lib/table.js";
import { h, svg, text, wrap } from "../src/lib/svg.js";
import { bar, line, stackedBar, tokenBudget, scatter, waterfall, chartTable } from "../src/lib/charts.js";

for (const { name, def, data } of await loadSims()) {
  const settings = [["defaults", {}]];
  for (const b of def.breaks || []) {
    settings.push([`break ${b.id}`, b.setup], [`fix ${b.id}`, { ...b.setup, ...b.fix.setup }]);
  }
  for (const [label, setup] of settings) {
    test(`${name}: renders with ${label}`, () => {
      const knobs = resolveKnobs(def, setup);
      stepsOf(def, data, knobs).forEach((step, i) => {
        const where = `${step.id} (${label})`;
        const state = stateAt(def, data, knobs, i);
        for (const progress of step.play ? [0, 0.5, 1] : [1]) {
          const out = step.view(state, knobs, data, progress).toString();
          assert.match(out, /<svg[^>]* role="img"/, where);
          assert.doesNotMatch(out, /NaN|undefined|Infinity/, where);
        }
        assert.ok(step.text(state, knobs, data).what, where);
        const table = step.table(state, knobs, data);
        assert.ok(table.rows.length > 0, `${where}: table has rows`);
        assert.ok(table.rows.every((r) => r.length === table.columns.length), `${where}: row width`);
        assert.match(tableNode(table).toString(), /<table><caption>/);
        if (step.ask) {
          const options = step.ask.options(state, knobs, data);
          const answer = step.ask.answer(state, knobs, data);
          assert.ok(Number.isInteger(answer) && answer >= 0 && answer < options.length, `${where}: ask.answer`);
        }
      });
    });
  }
  for (const b of def.breaks || []) {
    test(`${name}: ${b.id} has a valid prediction`, () => {
      assert.ok(b.predict.answer >= 0 && b.predict.answer < b.predict.options.length);
      for (const key of ["title", "symptom", "cause", "detect"]) assert.ok(b[key], key);
    });
  }
}

test("virtual nodes escape text and attributes, and skip empty children", () => {
  const out = h("g", { title: 'a "b" <c>', hidden: false, class: null }, "<x> & y", null, false, [h("title", {}, 0)]).toString();
  assert.equal(out, '<g title="a &quot;b&quot; &lt;c&gt;">&lt;x&gt; &amp; y<title>0</title></g>');
  assert.match(svg(10, text(1, 2, "hi")).toString(), /viewBox="0 0 340 10" role="img"/);
  assert.deepEqual(wrap("one two three four", 9), ["one two", "three", "four"]);
});

test("charts cope with zeros, one point, overflow and negative changes", () => {
  const specs = {
    bar: [bar, { items: [{ label: "a", value: 0 }] }],
    line: [line, { x: ["only"], series: [{ name: "s", values: [0] }] }],
    stackedBar: [stackedBar, { series: ["a", "b"], items: [{ label: "none", parts: [0, 0] }] }],
    tokenBudget: [tokenBudget, { limit: 100, segments: [{ label: "History", tokens: 250 }] }],
    scatter: [scatter, { xLabel: "x", yLabel: "y", points: [{ x: 0, y: 0 }] }],
    waterfall: [waterfall, { start: { label: "s", value: 10 }, steps: [{ label: "same", delta: 0 }, { label: "down", delta: -10 }] }],
  };
  for (const [kind, [draw, spec]] of Object.entries(specs)) {
    const out = draw(spec).toString();
    assert.doesNotMatch(out, /NaN|undefined|Infinity|="-/, kind);
    assert.ok(chartTable(kind, spec).rows.length > 0, kind);
  }
  assert.match(tokenBudget(specs.tokenBudget[1]).toString(), /⚠ Problem: 150 tokens too many/);
  assert.throws(() => stackedBar({ series: ["1", "2", "3", "4", "5", "6"], items: [] }), /at most 5 series/);
});
