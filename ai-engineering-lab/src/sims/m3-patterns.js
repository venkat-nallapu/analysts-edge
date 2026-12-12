// Page 3.3: five ways to arrange model calls, compared on one task.
import { h, svg, text, box, arrow, wrap } from "../lib/svg.js";

const DATA = "agent/patterns.json";
const HARD = ["orchestrator", "evaluator"]; // patterns that have a fault to show

const GUARD_LABELS = { orchestrator: "Check facts before writing", evaluator: "Limit rounds and set a pass rule" };

/** The pattern as these settings run it, with its bill. */
export function runOf(data, { pattern, fault, guard }) {
  const base = data.patterns[pattern];
  const broken = fault && data.faults[pattern];
  const variant = broken ? (guard ? broken.guarded : broken) : null;
  const calls = variant?.calls || base.calls;
  return {
    title: base.title,
    nodes: variant?.nodes || base.nodes,
    edges: variant?.edges || base.edges,
    calls,
    bad: broken && !guard ? broken.bad : [],
    note: variant?.note || "",
    bill: {
      calls: calls.length,
      tokens: calls.reduce((sum, c) => sum + c.tokens, 0),
      seconds: Math.max(...calls.map((c) => c.end_ms)) / 1000,
      quality: variant?.quality ?? base.quality,
    },
  };
}

const number = (n) => n.toLocaleString("en-US");
const label = (run, id) => run.nodes.find((n) => n.id === id)?.label || id;

function paragraphAt(content, y, attrs = {}) {
  const all = wrap(content, 44);
  return [all.map((l, i) => text(4, y + i * 18, l, attrs)), all.length * 18];
}

function graph(run) {
  const at = Object.fromEntries(run.nodes.map((n) => [n.id, n]));
  const bottom = Math.max(...run.nodes.map((n) => n.y)) + 26;
  const edges = run.edges.map(([from, to]) => {
    const a = at[from], b = at[to];
    const back = run.edges.some(([x, y]) => x === to && y === from);
    const shift = back ? (from < to ? -14 : 14) : 0; // two-way links are drawn side by side
    const dx = b.x - a.x, dy = b.y - a.y;
    const trim = Math.min(Math.abs(52 / (dx || 1e-9)), Math.abs(22 / (dy || 1e-9)));
    const vertical = Math.abs(dy) > Math.abs(dx);
    return arrow(a.x + dx * trim + (vertical ? shift : 0), a.y + dy * trim + (vertical ? 0 : shift),
      b.x - dx * trim + (vertical ? shift : 0), b.y - dy * trim + (vertical ? 0 : shift));
  });
  const [note, height] = run.note ? paragraphAt(`⚠ ${run.note}`, bottom + 18, { class: run.bad.length ? "problem" : "" }) : [null, 0];
  return svg(bottom + height + 14, edges,
    run.nodes.map((n) => {
      const bad = run.bad.includes(n.id);
      return h("g", {}, box(n.x - 52, n.y - 20, 104, 40, bad ? "problem" : "model"),
        text(n.x, n.y + 5, `${bad ? "⚠ " : ""}${n.label}`, { "text-anchor": "middle" }));
    }), note);
}

/** A timeline: one row per call, so parallel work shows as overlapping bars. */
function timeline(run, progress = 1) {
  const end = run.bill.seconds * 1000;
  const row = run.calls.length > 8 ? 15 : 30;
  const compact = row < 30;
  const rows = run.calls.map((c, i) => {
    const y = 8 + i * row;
    const from = c.start_ms / end, to = c.end_ms / end;
    const shown = Math.max(0, Math.min(1, (progress - from) / (to - from)));
    const bad = run.bad.includes(c.node);
    const x = 84 + from * 248;
    return h("g", {}, h("title", {}, `${label(run, c.node)}: ${(c.start_ms / 1000).toFixed(1)} s to ${(c.end_ms / 1000).toFixed(1)} s, ${number(c.tokens)} tokens`),
      compact && i > 1 ? null : text(4, y + 12, label(run, c.node).slice(0, 11)), // a long run: name the first two rows only
      h("rect", { x, y, width: Math.max(1, (to - from) * 248 * shown), height: compact ? 11 : 18, rx: 3, class: bad ? "s2" : "s1" }));
  });
  const y = 8 + run.calls.length * row;
  return svg(y + 28, rows, h("line", { x1: 84, y1: y + 2, x2: 332, y2: y + 2, class: "axis" }),
    text(84, y + 20, "0 s", { class: "quiet" }), text(332, y + 20, `${run.bill.seconds} s`, { "text-anchor": "end", class: "quiet" }));
}

function bill(run, single) {
  const rows = [["Model calls", "calls", (v) => String(v)], ["Tokens", "tokens", number],
    ["Time", "seconds", (v) => `${v} s`], ["Quality (of 10)", "quality", (v) => String(v)]];
  const times = (run.bill.tokens / single.tokens).toFixed(1);
  return svg(rows.length * 34 + 62,
    text(326, 18, "Single agent", { "text-anchor": "end", class: "quiet" }),
    text(206, 18, "This one", { "text-anchor": "end", class: "strong" }),
    rows.map(([name, key, show], i) => {
      const y = 46 + i * 34;
      return h("g", {}, h("line", { x1: 4, y1: y + 10, x2: 336, y2: y + 10, class: "grid" }),
        text(4, y, name), text(206, y, show(run.bill[key]), { "text-anchor": "end", class: "strong" }),
        text(326, y, show(single[key]), { "text-anchor": "end" }));
    }),
    text(4, rows.length * 34 + 52, `${times}× the tokens of a single agent`));
}

export default {
  id: "m3-patterns",
  title: "Orchestration patterns",
  real: "Call times, token counts and quality scores are made up to show the shape of each trade-off. Real results depend on the task and the model, so measure your own.",
  data: [DATA],
  knobs: [
    { id: "pattern", label: "Pattern", type: "select", default: "single", options: [
      { value: "single", label: "Single agent with tools" }, { value: "chain", label: "Prompt chain" }, { value: "router", label: "Router" },
      { value: "orchestrator", label: "Orchestrator and workers" }, { value: "evaluator", label: "Evaluator and optimiser" }] },
    { id: "fault", label: "Show what can go wrong", type: "toggle", default: false, hidden: (knobs) => !HARD.includes(knobs.pattern) },
    { id: "guard", type: "toggle", default: false, label: (knobs) => GUARD_LABELS[knobs.pattern] || "Guard",
      hidden: (knobs) => !knobs.fault || !HARD.includes(knobs.pattern) },
  ],
  init: (data, knobs) => ({ run: runOf(data[DATA], knobs), single: runOf(data[DATA], { pattern: "single" }).bill, flags: [] }),
  steps: [
    {
      id: "pick",
      title: "Pick a pattern",
      actions: [{ knob: "pattern", label: "Try the next pattern" }],
      run: (state) => state,
      view: (state, knobs, data) => {
        const all = Object.entries(data[DATA].patterns);
        const [task, height] = paragraphAt(data[DATA].task, 20, { class: "strong" });
        return svg(height + 18 + all.length * 40, task,
          all.map(([key, p], i) => {
            const y = height + 18 + i * 40;
            const on = key === knobs.pattern;
            return h("g", {}, box(4, y, 332, 32, on ? "picked" : ""), text(14, y + 21, `${on ? "✓ " : ""}${p.title}`));
          }));
      },
      text: (state) => ({
        what: `One task, five ways to arrange the model calls. Chosen: ${state.run.title}.`,
        how: "Each pattern decides who calls the model, in what order and with what context.",
        why: "More parts cost more and break in more places. Pick the simplest one that works.",
      }),
      table: (state, knobs, data) => ({ caption: "The five patterns", columns: ["Pattern", "Model calls", "Chosen"],
        rows: Object.entries(data[DATA].patterns).map(([key, p]) => [p.title, String(p.calls.length), key === knobs.pattern ? "Yes" : "No"]) }),
    },
    {
      id: "shape",
      title: "The shape",
      run: (state) => state,
      view: (state) => graph(state.run),
      text: (state) => ({
        what: `${state.run.title}: ${state.run.nodes.map((n) => n.label).join(", ")}.`,
        how: "Boxes are model calls or tools. Arrows show which output feeds which input.",
        why: "Every arrow is a place where information can be lost or an error passed on.",
      }),
      table: (state) => ({ caption: "Links", columns: ["From", "To"],
        rows: state.run.edges.map(([from, to]) => [label(state.run, from), label(state.run, to)]) }),
    },
    {
      id: "run",
      title: "Run it",
      play: true,
      run: (state) => ({ ...state, flags: state.run.bad.length ? ["problem"] : [] }),
      view: (state, knobs, data, progress = 1) => timeline(state.run, progress),
      text: (state) => ({
        what: `${state.run.bill.calls} model calls in ${state.run.bill.seconds} seconds. Bars that overlap ran at the same time.`,
        how: "A call can start only when the calls it depends on have finished.",
        why: state.run.note || "Parallel work saves time but not tokens.",
      }),
      table: (state) => ({ caption: "Calls", columns: ["Call", "Start", "End", "Tokens"],
        rows: state.run.calls.map((c) => [label(state.run, c.node), `${(c.start_ms / 1000).toFixed(1)} s`, `${(c.end_ms / 1000).toFixed(1)} s`, number(c.tokens)]) }),
    },
    {
      id: "bill",
      title: "The bill",
      run: (state) => state,
      view: (state) => bill(state.run, state.single),
      text: (state) => ({
        what: `${number(state.run.bill.tokens)} tokens, ${state.run.bill.seconds} seconds, quality ${state.run.bill.quality} of 10.`,
        how: "Tokens are added over all calls. Time is from the first call to the last answer.",
        why: "Extra quality must be worth the extra cost and delay. Check it on your own test cases.",
      }),
      table: (state) => ({ caption: "Compared with the single agent", columns: ["Measure", "This pattern", "Single agent"],
        rows: [["Model calls", String(state.run.bill.calls), String(state.single.calls)], ["Tokens", number(state.run.bill.tokens), number(state.single.tokens)],
          ["Seconds", String(state.run.bill.seconds), String(state.single.seconds)], ["Quality", String(state.run.bill.quality), String(state.single.quality)]] }),
    },
    {
      id: "when",
      title: "When to use it",
      run: (state) => state,
      view: (state, knobs, data) => {
        let y = 22;
        const rules = data[DATA].patterns[knobs.pattern].rules.map((rule) => {
          const [node, height] = paragraphAt(`• ${rule}`, y + 14);
          y += height + 10;
          return node;
        });
        const [last, height] = paragraphAt("Start with the simplest pattern that works.", y + 24, { class: "strong" });
        return svg(y + 24 + height, text(4, 16, state.run.title, { class: "strong" }), rules, last);
      },
      text: (state) => ({
        what: `Rules of thumb for: ${state.run.title}.`,
        how: "Compare patterns on the same test set before you choose.",
        why: "Interviewers listen for the reason to add each part, not for the longest diagram.",
      }),
      table: (state, knobs, data) => ({ caption: "When to use it", columns: ["Rule"],
        rows: data[DATA].patterns[knobs.pattern].rules.map((r) => [r]) }),
    },
  ],
  breaks: [
    {
      id: "cascade",
      title: "One wrong fact spreads",
      setup: { pattern: "orchestrator", fault: true, guard: false },
      startStep: "shape",
      predict: { prompt: "Worker 2 returns a wrong price. What does the writer do with it?",
        options: ["Notices and drops it", "Repeats it confidently", "Asks the planner to check"], answer: 1 },
      symptom: "The final page states a wrong price as fact.",
      cause: "The writer trusts its workers, and nothing checks them.",
      detect: "Check claims against sources, and test each worker on its own.",
      fix: { setup: { guard: true }, text: "Require sources and add a check step before writing." },
      atlas: "agent-cascade",
    },
    {
      id: "critic-loop",
      title: "The critic is never satisfied",
      setup: { pattern: "evaluator", fault: true, guard: false },
      startStep: "run",
      predict: { prompt: "The critic always asks for a change and there is no limit. What happens?",
        options: ["It stops after 2 rounds", "Rounds and tokens keep climbing", "The writer refuses"], answer: 1 },
      symptom: "Ten rounds, about five times the tokens, and the draft is no better.",
      cause: "No maximum number of rounds and no clear rule for passing.",
      detect: "Alert on long runs, and compare quality between rounds.",
      fix: { setup: { guard: true }, text: "Set a maximum number of rounds and a pass rule the critic can check." },
      atlas: "agent-critic-loop",
    },
    {
      id: "over-engineering",
      title: "Many agents for a small job",
      setup: { pattern: "orchestrator", fault: false, guard: false },
      startStep: "bill",
      predict: { prompt: "One agent can already do this comparison. What do a planner, three workers and a writer add?",
        options: ["Much better quality", "About the same quality at several times the cost", "Lower cost"], answer: 1 },
      symptom: "About four times the tokens of a single agent, for the same quality score.",
      cause: "The pattern was chosen for how it looks, not for a failure seen in tests.",
      detect: "Run the single agent on the same test cases and compare cost and quality.",
      fix: { setup: { pattern: "single" }, text: "Use the single agent until tests show it falls short." },
      atlas: "agent-over-engineering",
    },
  ],
};
