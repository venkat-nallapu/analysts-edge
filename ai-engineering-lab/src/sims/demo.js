// A three-step example that shows the engine working. It counts words.
import { h, svg, text, pill, box, problem, arrow } from "../lib/svg.js";
import { bar } from "../lib/charts.js";

const DATA = "demo.json";

const words = (sentence) => sentence.toLowerCase().match(/[a-z]+/g) || [];

/** Words in rows of pills. Returns [nodes, height]. */
function pills(list, kindOf) {
  let x = 4, y = 4;
  const nodes = list.map((word) => {
    const w = word.length * 9 + 22;
    if (x + w > 336) { x = 4; y += 32; }
    const node = pill(x, y, w, word, kindOf(word));
    x += w + 6;
    return node;
  });
  return [nodes, y + 34];
}

export default {
  id: "demo",
  title: "Demo: find the most common words",
  real: "This is a demo of the step player. It counts whole words; real language models work with subword tokens.",
  data: [DATA],
  knobs: [
    { id: "sentence", label: "Sentence", type: "select", default: "cat",
      options: [{ value: "cat", label: "About a cat" }, { value: "exam", label: "About an exam" }] },
    { id: "topK", label: "Words to keep", type: "range", min: 1, max: 5, step: 1, default: 3,
      help: "How many of the most common words are picked at the end." },
    { id: "ignoreSmall", label: "Ignore small words", type: "toggle", default: true },
  ],
  init: (data, knobs) => ({ sentence: data[DATA].sentences[knobs.sentence] }),
  steps: [
    {
      id: "split",
      title: "Cut the sentence into words",
      run: (state) => ({ ...state, words: words(state.sentence) }),
      view: (state) => {
        const [nodes, height] = pills(state.words, () => "");
        return svg(height, nodes);
      },
      text: (state) => ({
        what: `The sentence became ${state.words.length} separate words.`,
        how: "Everything is lower-cased, then each run of letters becomes one word.",
        why: "A program can only count things once they are separate items.",
      }),
      table: (state) => ({ caption: "Words in order", columns: ["Position", "Word"],
        rows: state.words.map((w, i) => [String(i + 1), w]) }),
    },
    {
      id: "count",
      title: "Count each word",
      play: true,
      run: (state, knobs, data) => {
        const skip = knobs.ignoreSmall ? data[DATA].small : [];
        const counts = new Map();
        for (const w of state.words) if (!skip.includes(w)) counts.set(w, (counts.get(w) || 0) + 1);
        return { ...state, counts: [...counts].sort((a, b) => b[1] - a[1]) };
      },
      view: (state, knobs, data, progress = 1) => {
        return bar({ items: state.counts.slice(0, 6).map(([label, value]) => ({ label, value })) }, progress);
      },
      text: (state, knobs) => ({
        what: `Each bar shows how often a word appears. ${knobs.ignoreSmall ? "Small words are left out." : "Small words are counted too."}`,
        how: "One pass over the list adds one to that word's count.",
        why: "Counting is the simplest way to guess what a text is about.",
      }),
      table: (state) => ({ caption: "Word counts", columns: ["Word", "Count"],
        rows: state.counts.map(([w, n]) => [w, String(n)]) }),
      ask: {
        prompt: "Which word will be picked first?",
        options: (state) => state.counts.slice(0, 3).map(([w]) => w).reverse(),
        answer: (state) => Math.min(state.counts.length, 3) - 1,
        reveal: "The word with the highest count goes first. A tie goes to the word that appeared earlier.",
      },
    },
    {
      id: "top",
      title: "Pick the most common",
      run: (state, knobs) => ({ ...state, top: state.counts.slice(0, knobs.topK) }),
      view: (state, knobs) => {
        const useless = !knobs.ignoreSmall;
        const names = state.top.map(([w]) => w);
        const [nodes, height] = pills(names, () => "picked");
        return svg(height + 92,
          h("g", { transform: "translate(0 24)" }, nodes),
          useless ? problem(2, 22, 336, height + 4) : null,
          arrow(170, height + 34, 170, height + 56, true),
          box(70, height + 60, 200, 30, "model"),
          text(170, height + 80, useless ? "A vague summary" : "A useful summary", { "text-anchor": "middle" }));
      },
      text: (state, knobs) => ({
        what: `The top ${state.top.length} words are: ${state.top.map(([w]) => w).join(", ")}.`,
        how: "The counts are sorted from high to low and the first few are kept.",
        why: knobs.ignoreSmall ? "These words hint at the topic of the sentence."
          : "Small words crowd out the words that carry the topic.",
      }),
      table: (state) => ({ caption: "Picked words", columns: ["Rank", "Word", "Count"],
        rows: state.top.map(([w, n], i) => [String(i + 1), w, String(n)]) }),
    },
  ],
  breaks: [{
    id: "count-everything",
    title: "Small words take over",
    setup: { ignoreSmall: false },
    startStep: "top",
    predict: { prompt: "If small words are counted, what lands at the top?",
      options: ["The topic words", "Words like 'the'", "Nothing changes"], answer: 1 },
    symptom: "The top words include 'the', which says nothing about the topic.",
    cause: "Small words are the most frequent words in almost any English text.",
    detect: "Look at the picked words for a few different texts. The same words every time is a warning.",
    fix: { setup: { ignoreSmall: true }, text: "Leave small words out before counting." },
  }],
};
