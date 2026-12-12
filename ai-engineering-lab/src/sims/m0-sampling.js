// Page 0.1: logits, softmax, temperature, top-p and sampling.
import { h, svg, text, pill } from "../lib/svg.js";
import { paragraph } from "../lib/charts.js";
import { rng } from "../lib/rng.js";

export const PROMPT = "Your refund will arrive in";
export const CANDIDATES = [["5", 3.1], ["7", 2.4], ["a", 1.9], ["3", 1.2], ["the", 0.8], ["two", 0.5], ["about", 0.3], ["Mars", -2.0]];
export const DRAWS = 20;

/** Probabilities from scores. Temperature 0 means: all of it to the highest score. */
export function softmax(logits, temperature = 1) {
  const max = Math.max(...logits);
  if (temperature === 0) {
    const winner = logits.indexOf(max);
    return logits.map((_, i) => (i === winner ? 1 : 0));
  }
  const raised = logits.map((l) => Math.exp((l - max) / temperature)); // subtract the max to avoid overflow
  const total = raised.reduce((a, b) => a + b, 0);
  return raised.map((v) => v / total);
}

/** Keeps the smallest set of most likely tokens that reaches p, then rescales it to 100%. */
export function topP(probs, p) {
  const order = probs.map((_, i) => i).sort((a, b) => probs[b] - probs[a]);
  const kept = new Set();
  let total = 0;
  for (const i of order) {
    kept.add(i);
    total += probs[i];
    if (total >= p - 1e-9) break;
  }
  return probs.map((v, i) => (kept.has(i) ? v / total : 0));
}

export function sample(probs, random) {
  let left = random();
  for (let i = 0; i < probs.length; i++) {
    left -= probs[i];
    if (left < 0 && probs[i] > 0) return i;
  }
  return probs.findLastIndex((v) => v > 0);
}

const names = CANDIDATES.map(([name]) => name);
const scores = CANDIDATES.map(([, score]) => score);
const percent = (v) => `${(v * 100).toFixed(1)}%`;

/** One row per candidate. `from` is where a zero-length bar starts, so negative scores point left. */
function bars(values, label, { low = 0, high = 1, faded = () => false, note = () => "" } = {}) {
  const left = 58, width = 196;
  const x = (v) => left + ((v - low) / (high - low)) * width;
  return svg(names.length * 26 + 30,
    text(4, 16, `“${PROMPT} …”`, { class: "strong" }),
    values.map((v, i) => {
      const y = 28 + i * 26;
      return h("g", { class: faded(i) ? "faded" : null }, h("title", {}, `${names[i]}: ${label(v)}${note(i)}`),
        text(50, y + 14, names[i], { "text-anchor": "end", class: "mono" }),
        h("rect", { x: Math.min(x(v), x(0)), y: y + 3, width: Math.max(1, Math.abs(x(v) - x(0))), height: 14, rx: 3,
          class: faded(i) ? "other" : "s1" }),
        text(336, y + 15, `${label(v)}${note(i)}`, { "text-anchor": "end" }));
    }));
}

const table = (caption, column, values, format) => ({ caption, columns: ["Next word", column],
  rows: values.map((v, i) => [names[i], format(v, i)]) });

export default {
  id: "m0-sampling",
  title: "How the model picks the next word",
  real: "The eight candidates and their scores are made up. A real model scores every token in its vocabulary, often more than 100,000, and some providers change how temperature and top-p combine.",
  knobs: [
    { id: "temperature", label: "Temperature", type: "range", min: 0, max: 2, step: 0.1, default: 1,
      help: "Low makes the likely words more likely. High evens them out." },
    { id: "topP", label: "Top-p", type: "range", min: 0.5, max: 1, step: 0.05, default: 0.9,
      help: "Keep only the most likely words whose chances add up to this much." },
    { id: "seed", label: "Sample number", type: "count", max: 99, default: 0 },
  ],
  init: () => ({}),
  steps: [
    {
      id: "logits",
      title: "Scores (logits)",
      run: (state) => ({ ...state, logits: scores }),
      view: (state) => bars(state.logits, (v) => v.toFixed(1), { low: -2.5, high: 3.5 }),
      text: () => ({
        what: "The model gave each possible next word a raw score, called a logit.",
        how: "The last layer of the network outputs one number for every token it knows. They can be negative.",
        why: "Scores are not chances yet. They do not add up to anything.",
      }),
      table: (state) => table("Raw scores", "Logit", state.logits, (v) => v.toFixed(1)),
    },
    {
      id: "softmax",
      title: "Turn scores into chances (softmax)",
      run: (state) => ({ ...state, plain: softmax(scores) }),
      view: (state) => bars(state.plain, percent),
      text: () => ({
        what: "The bars are now probabilities that add up to 100%. Temperature is 1 here.",
        how: "Softmax makes every score positive with e raised to the score, then shares out 100% in proportion.",
        why: "A higher score gets a much bigger share, but weak words keep a small chance.",
      }),
      table: (state) => table("Probabilities at temperature 1", "Probability", state.plain, percent),
      ask: {
        prompt: "“5” has the top score. What share will it get?",
        options: () => ["100%", "A bit under half", "12.5%, an equal share"],
        answer: () => 1,
        reveal: "It leads, but the other words still share more than half.",
      },
    },
    {
      id: "temperature",
      title: "Temperature",
      run: (state, knobs) => ({ ...state, warm: softmax(scores, knobs.temperature) }),
      view: (state) => bars(state.warm, percent),
      text: (state, knobs) => ({
        what: `At temperature ${knobs.temperature}, “${names[0]}” has ${percent(state.warm[0])}. Move the slider in the settings and watch the bars.`,
        how: knobs.temperature === 0
          ? "At 0 there is no division: the highest score simply wins."
          : "Every score is divided by the temperature before softmax. Below 1 sharpens the bars, above 1 flattens them.",
        why: "Use low values for facts and extraction, and higher ones for varied writing.",
      }),
      table: (state, knobs) => table(`Probabilities at temperature ${knobs.temperature}`, "Probability", state.warm, percent),
    },
    {
      id: "top-p",
      title: "Cut the unlikely tail (top-p)",
      run: (state, knobs) => ({ ...state, cut: topP(state.warm, knobs.topP) }),
      view: (state) => bars(state.warm, percent,
        { faded: (i) => state.cut[i] === 0, note: (i) => (state.cut[i] ? " ✓" : "") }),
      text: (state, knobs) => ({
        what: `Top-p is ${knobs.topP}. ${state.cut.filter(Boolean).length} words marked ✓ stay. The faded ones cannot be picked.`,
        how: "Words are taken from most likely downwards until their chances reach top-p. The survivors are rescaled to 100%.",
        why: "It removes odd picks such as “Mars” without making every answer identical.",
      }),
      table: (state) => ({ caption: "Top-p cut", columns: ["Next word", "Before", "After the cut"],
        rows: state.warm.map((v, i) => [names[i], percent(v), state.cut[i] ? percent(state.cut[i]) : "removed"]) }),
    },
    {
      id: "sample",
      title: `Sample ${DRAWS} times`,
      actions: [{ knob: "seed", label: "Sample again" }],
      run: (state, knobs) => {
        const random = rng(knobs.seed + 7);
        return { ...state, draws: Array.from({ length: DRAWS }, () => names[sample(state.cut, random)]) };
      },
      view: (state) => {
        const different = new Set(state.draws).size;
        const [note] = paragraph(different === 1 ? "All 20 picks are the same word." : `${different} different words from one prompt.`,
          4, 176, { width: 42 });
        return svg(208, text(4, 16, `“${PROMPT} …”`, { class: "strong" }),
          state.draws.map((word, i) => pill(4 + (i % 5) * 67, 28 + Math.floor(i / 5) * 36, 62, word)), note);
      },
      text: (state, knobs) => ({
        what: new Set(state.draws).size === 1
          ? `All ${DRAWS} picks are “${state.draws[0]}”.`
          : `${DRAWS} picks from the same prompt gave different words. Press “Sample again” for another run.`,
        how: knobs.temperature === 0
          ? "At temperature 0 there is nothing random left, so every pick is the top word."
          : "Each pick is a weighted random draw from the words that survived the cut.",
        why: "This is why one prompt can give different answers, and why tests above temperature 0 can be flaky.",
      }),
      table: (state) => ({ caption: `${DRAWS} samples`, columns: ["Next word", "Times picked"],
        rows: [...new Set(state.draws)].map((word) => [word, String(state.draws.filter((d) => d === word).length)]) }),
    },
  ],
};
