// Page 0.1: the context window is a budget.
import { h, svg, text } from "../lib/svg.js";
import { tokenBudget, paragraph } from "../lib/charts.js";

export const LIMIT = 4000;
export const TURN = 150; // tokens in one turn of chat
export const SUMMARY = 200;
export const START_TURNS = 6;
export const FIXED = { system: 300, tools: 600, retrieved: 1200, question: 50 };

/** What fits after `turns` turns of chat, and what had to go. mode: "truncate" or "summarise". */
export function fit(turns, mode) {
  const fixed = FIXED.system + FIXED.tools + FIXED.retrieved + FIXED.question;
  let dropped = 0;
  const summary = () => (mode === "summarise" && dropped ? SUMMARY : 0);
  while (dropped < turns && fixed + (turns - dropped) * TURN + summary() > LIMIT) dropped++;
  return { turns, dropped, summary: summary(), history: (turns - dropped) * TURN + summary(),
    used: fixed + (turns - dropped) * TURN + summary() };
}

const number = (n) => n.toLocaleString("en-IN");

const segments = (history, label = "Chat history") => [
  { label: "System prompt", tokens: FIXED.system },
  { label: "Tool definitions", tokens: FIXED.tools },
  { label: label, tokens: history },
  { label: "Retrieved chunks", tokens: FIXED.retrieved },
  { label: "Question", tokens: FIXED.question },
];

const budgetTable = (parts, caption) => {
  const used = parts.reduce((sum, p) => sum + p.tokens, 0);
  return { caption, columns: ["Part", "Tokens"],
    rows: [...parts.map((p) => [p.label, number(p.tokens)]), [used > LIMIT ? "Over the limit" : "Room left", number(Math.abs(LIMIT - used))]] };
};

/** One small square per turn of chat; dropped ones are faded and dashed. */
function turnGrid(result, top) {
  return Array.from({ length: result.turns }, (_, i) => {
    const gone = i < result.dropped;
    const x = 4 + (i % 9) * 37, y = top + Math.floor(i / 9) * 30;
    return h("g", { class: gone ? "faded" : null }, h("title", {}, `Turn ${i + 1}: ${gone ? "dropped" : "kept"}`),
      h("rect", { x, y, width: 33, height: 25, rx: 5, class: "shape", "stroke-dasharray": gone ? "4 3" : null }),
      text(x + 16.5, y + 17, gone ? `✗${i + 1}` : String(i + 1), { "text-anchor": "middle" }));
  });
}

const turnCount = (knobs) => START_TURNS + knobs.added * 10;

function history(state, caption) {
  const rows = Math.ceil(state.result.turns / 9);
  const [note] = paragraph(caption, 4, 40 + rows * 30, { width: 44 });
  return svg(40 + rows * 30 + 62,
    text(4, 16, `${number(state.result.used)} of ${number(LIMIT)} tokens used`, { class: "strong" }),
    turnGrid(state.result, 28), note);
}

export default {
  id: "m0-context",
  title: "The context window is a budget",
  real: "Real windows are often 100,000 tokens or far more, and the reply needs room in the same window. The numbers here are small so you can see them overflow.",
  knobs: [
    { id: "added", label: "Turns added", type: "count", max: 3, default: 0 },
    { id: "mode", label: "When the window is full", type: "select", default: "truncate", options: [
      { value: "truncate", label: "Truncate from the start" }, { value: "summarise", label: "Summarise old turns" }] },
  ],
  init: () => ({}),
  steps: [
    {
      id: "empty",
      title: "An empty window",
      run: (state) => state,
      view: () => tokenBudget({ limit: LIMIT, segments: [] }),
      text: () => ({
        what: `A window of ${number(LIMIT)} tokens, with nothing in it yet.`,
        how: "The window holds everything the model reads in one call, plus the reply it writes.",
        why: "It is a fixed budget. Everything you add leaves less room for the rest.",
      }),
      table: () => budgetTable([], "Empty window"),
    },
    {
      id: "fill",
      title: "Fill it",
      play: true,
      run: (state) => ({ ...state, start: START_TURNS * TURN }),
      view: (state, knobs, data, progress = 1) => {
        const all = segments(state.start);
        const shown = Math.ceil(progress * all.length);
        return tokenBudget({ limit: LIMIT, segments: all.map((s, i) => (i < shown ? s : { ...s, tokens: 0 })) });
      },
      text: (state) => ({
        what: `Instructions, tools, ${START_TURNS} turns of chat, retrieved text and the question are all in.`,
        how: `The application builds this whole block and sends it on every call. The chat history is ${number(state.start)} tokens so far.`,
        why: "You pay for all of it each time, including the parts that never change.",
      }),
      table: (state) => budgetTable(segments(state.start), "A full request"),
    },
    {
      id: "long",
      title: "A long conversation",
      actions: [{ knob: "added", label: (knobs) => (knobs.added >= 3 ? "Start the chat again" : "Add 10 turns") }],
      run: (state, knobs) => ({ ...state, result: fit(turnCount(knobs), "truncate") }),
      view: (state) => history(state, state.result.dropped
        ? `⚠ Problem: ${state.result.dropped} oldest turns were dropped to make room.`
        : "Every turn still fits."),
      text: (state) => ({
        what: state.result.dropped
          ? `After ${state.result.turns} turns the history no longer fits. The ${state.result.dropped} oldest turns are dropped.`
          : `${state.result.turns} turns of chat fit. Press “Add 10 turns”.`,
        how: `Each turn here is ${TURN} tokens. The other parts keep their size, so only the history can give way.`,
        why: "Nothing tells the user that text was dropped. The bot simply stops knowing it.",
      }),
      table: (state) => budgetTable(segments(state.result.history), `${state.result.turns} turns, oldest dropped`),
    },
    {
      id: "policy",
      title: "What gets dropped matters",
      actions: [{ knob: "mode", label: (knobs) => (knobs.mode === "truncate" ? "Summarise old turns instead" : "Truncate instead") }],
      run: (state, knobs) => ({ ...state, result: fit(turnCount(knobs), knobs.mode) }),
      view: (state, knobs) => history(state, !state.result.dropped
        ? "Nothing is dropped yet. Add turns on the step before."
        : knobs.mode === "truncate"
          ? "⚠ Problem: turn 1, where the customer named their plan, is gone."
          : `A ${SUMMARY}-token summary replaces the faded turns, so the plan is still known.`),
      text: (state, knobs) => ({
        what: !state.result.dropped
          ? "The whole chat still fits, so neither method has anything to do yet."
          : knobs.mode === "truncate"
            ? `The oldest ${state.result.dropped} turns are cut, including turn 1 with the customer's plan.`
            : `The oldest ${state.result.dropped} turns are replaced by a ${SUMMARY}-token summary.`,
        how: knobs.mode === "truncate"
          ? "Truncating is simple and free: delete from the start until it fits."
          : "A model call writes the summary. It costs a little, and it can leave out or distort a detail.",
        why: "Agents and chatbots silently forget instructions when this is done badly. Keep key facts and rules pinned.",
      }),
      table: (state, knobs) => budgetTable(segments(state.result.history, knobs.mode === "summarise" ? "Chat history and summary" : "Chat history"),
        knobs.mode === "truncate" ? "After truncating" : "After summarising"),
    },
  ],
};
