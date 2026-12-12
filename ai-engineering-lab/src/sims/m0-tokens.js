// Page 0.1: how text becomes tokens.
import { h, svg, text, box, wrap } from "../lib/svg.js";
import { tokenize } from "../lib/tokens.js";

export const SAMPLES = {
  refund: "Refunds take 5–7 working days.",
  word: "unbelievably",
  hindi: "मेरा रिचार्ज नहीं हुआ",
};

const characters = (s) => [...s].length;
const ratio = (state) => (state.tokens.length ? (characters(state.text) / state.tokens.length).toFixed(1) : "0");
const visible = (piece) => piece.replace(/ /g, "·") || "…";

/** Pills in rows, left to right. Returns [nodes, height]. */
function pills(tokens, count, top) {
  let x = 4, y = top;
  const nodes = tokens.slice(0, count).map((t) => {
    const w = Math.max(characters(visible(t.text)) * 9 + 14, String(t.id).length * 8 + 6);
    if (x + w > 336) { x = 4; y += 48; }
    const node = h("g", {}, h("title", {}, `"${t.text}" has id ${t.id}`),
      h("rect", { x, y, width: w, height: 24, rx: 12, class: "shape" }),
      text(x + w / 2, y + 17, visible(t.text), { "text-anchor": "middle", class: "mono" }),
      text(x + w / 2, y + 39, String(t.id), { "text-anchor": "middle", class: "quiet" }));
    x += w + 4;
    return node;
  });
  return [nodes, y + 46 - top];
}

function sentence(state) {
  const lines = wrap(state.text, 36);
  return [h("g", {}, box(4, 4, 332, lines.length * 22 + 16, "user"),
    lines.map((line, i) => text(14, 28 + i * 22, line))), lines.length * 22 + 24];
}

const tokenTable = (state, caption) => ({ caption, columns: ["#", "Piece", "Token id", "Kind"],
  rows: state.tokens.map((t, i) => [String(i + 1), visible(t.text), String(t.id),
    { word: "in the vocabulary", char: "single character", byte: "half of a non-English character" }[t.kind]]) });

export default {
  id: "m0-tokens",
  title: "How text becomes tokens",
  real: "This toy tokenizer has a few hundred fixed pieces and counts every non-English character as two tokens. Real tokenizers have tens of thousands of pieces or more, learned from data (usually with BPE), so their counts differ.",
  knobs: [
    { id: "sample", label: "Sentence", type: "select", default: "refund", options: [
      { value: "refund", label: "An English sentence" }, { value: "word", label: "One long word" },
      { value: "hindi", label: "A Hindi sentence" }, { value: "custom", label: "Type your own" }] },
    { id: "custom", label: "Your own text", type: "text", default: "", maxLength: 120,
      help: "Used when Sentence is set to “Type your own”." },
  ],
  init: (data, knobs) => ({ text: SAMPLES[knobs.sample] ?? (knobs.custom || "Type your own text in the settings.") }),
  steps: [
    {
      id: "text",
      title: "Your text",
      run: (state) => state,
      view: (state) => {
        const [node, height] = sentence(state);
        return svg(height, node);
      },
      text: (state) => ({
        what: `Your sentence, as typed: ${characters(state.text)} characters.`,
        how: "A model cannot read letters or words directly. A tokenizer must cut the text up first.",
        why: "Everything a model reads or writes is counted in these pieces.",
      }),
      table: (state) => ({ caption: "The text", columns: ["Text", "Characters"], rows: [[state.text, String(characters(state.text))]] }),
    },
    {
      id: "split",
      title: "Split into pieces",
      play: true,
      run: (state) => ({ ...state, tokens: tokenize(state.text) }),
      view: (state, knobs, data, progress = 1) => {
        const [node, top] = sentence(state);
        const [shown, height] = pills(state.tokens, Math.ceil(progress * state.tokens.length), top + 4);
        return svg(top + height + 8, node, shown);
      },
      text: (state) => ({
        what: `The text is cut into ${state.tokens.length} pieces. The number under each piece is its token id. A dot marks a space.`,
        how: "At each position the longest known piece wins. Anything unknown is split into single characters.",
        why: "The model only ever sees the ids, not the letters. That is one reason models can miscount letters.",
      }),
      table: (state) => tokenTable(state, "Tokens and their ids"),
    },
    {
      id: "count",
      title: "Count the tokens",
      run: (state) => state,
      view: (state) => {
        const longest = Math.max(characters(state.text), state.tokens.length, 1);
        const row = (y, label, value, cls) => h("g", {}, text(4, y, `${label}: ${value}`, { class: "strong" }),
          h("rect", { x: 4, y: y + 8, width: Math.max(2, (value / longest) * 328), height: 18, rx: 4, class: cls }));
        return svg(130, row(20, "Tokens", state.tokens.length, "s1"), row(70, "Characters", characters(state.text), "s2"),
          text(4, 122, `${ratio(state)} characters per token`));
      },
      text: (state) => ({
        what: `${state.tokens.length} tokens, ${characters(state.text)} characters: ${ratio(state)} characters per token.`,
        how: "For English, common real tokenizers average about 4 characters per token. Text with rarer pieces, such as Hindi, usually gets fewer.",
        why: "You pay per token, and context limits are in tokens. The same message can cost more in one language than another.",
      }),
      table: (state) => ({ caption: "Counts", columns: ["Measure", "Value"],
        rows: [["Tokens", String(state.tokens.length)], ["Characters", String(characters(state.text))], ["Characters per token", ratio(state)]] }),
    },
  ],
};
