// Page 0.2: prefill and decode, the KV cache, quantisation and batching. All figures are illustrative.
import { h, svg, text, box } from "../lib/svg.js";
import { line, paragraph } from "../lib/charts.js";

const DATA = "m0/inference.json";

/** Bytes of keys and values kept for one token: 2 (K and V) x layers x KV heads x head size x bytes. */
export const kvBytesPerToken = (model, bytes) => 2 * model.layers * model.kvHeads * model.headSize * bytes;

export function estimate(data, { precision, prompt, users, cache, gpu }) {
  const perToken = kvBytesPerToken(data.model, data.kvBytesPerValue[precision]);
  const output = data.outputTokens;
  const weights = data.weightsGB[precision];
  const kvPerUser = cache ? (perToken * (prompt + output)) / 1e9 : 0;
  const kv = kvPerUser * users;
  const batch = data.batching.find((b) => b.users === users);
  const each = (batch.totalTokensPerSecond / users) * data.decodeSpeedup[precision];
  const prefill = prompt / data.prefillTokensPerSecond;
  // Without the cache, every new token first reprocesses all the tokens before it.
  const decode = cache ? output / each
    : output / each + (output * prompt + (output * (output - 1)) / 2) / data.prefillTokensPerSecond;
  return { perToken, weights, kvPerUser, kv, memory: weights + kv, fits: weights + kv <= gpu,
    each, total: each * users, ttft: prefill, decode, speed: output / decode };
}

const seconds = (s) => (s < 10 ? `${s.toFixed(1)} s` : `${Math.round(s)} s`);
const gb = (n) => `${n < 10 ? n.toFixed(1) : Math.round(n)} GB`;
const whole = (n) => Math.round(n).toLocaleString("en-US"); // 131,072, as the text books write it

const flags = (result) => [
  result.fits ? null : "oom",
  result.ttft >= 5 ? "slow-start" : null,
].filter(Boolean);

/** Prefill then decode as one bar, on a scale of `longest` seconds. */
function timeline(y, label, result, longest) {
  const scale = 328 / longest;
  const first = Math.max(3, result.ttft * scale);
  return h("g", {},
    text(4, y + 14, label, { class: "strong" }),
    h("rect", { x: 4, y: y + 22, width: first, height: 22, class: "s1 gap" }, h("title", {}, `Prefill: ${seconds(result.ttft)}`)),
    h("rect", { x: 4 + first, y: y + 22, width: Math.max(3, result.decode * scale), height: 22, class: "s2 gap" },
      h("title", {}, `Decode: ${seconds(result.decode)}`)),
    text(4, y + 62, `Prefill ${seconds(result.ttft)} (first token), decode ${seconds(result.decode)}`));
}

/** n steps, each a row: the cells computed at that step. */
function grid(x, label, cached, chosen) {
  const n = 8;
  const cells = [];
  for (let row = 0; row < n; row++) {
    for (let col = 0; col <= row; col++) {
      const computed = !cached || col === row;
      cells.push(h("rect", { x: x + col * 18, y: 48 + row * 18, width: 15, height: 15, rx: 3,
        class: computed ? "s1" : "shape" }));
    }
  }
  return h("g", {},
    text(x, 16, label, { class: "strong" }),
    text(x, 36, chosen ? "✓ your setting" : "", { class: "quiet" }),
    cells,
    text(x, 214, `${cached ? n : (n * (n + 1)) / 2} computed`));
}

function memoryBar(result, gpu) {
  const scale = 320 / Math.max(result.memory, gpu);
  const line = 4 + gpu * scale;
  return svg(result.fits ? 170 : 192,
    text(4, 16, `Weights ${gb(result.weights)} + KV cache ${gb(result.kv)}`, { class: "strong" }),
    h("rect", { x: 4, y: 40, width: result.weights * scale, height: 30, class: "s1 gap" }, h("title", {}, `Weights: ${gb(result.weights)}`)),
    h("rect", { x: 4 + result.weights * scale, y: 40, width: Math.max(1, result.kv * scale), height: 30, class: "s2 gap" },
      h("title", {}, `KV cache: ${gb(result.kv)}`)),
    h("line", { x1: line, y1: 32, x2: line, y2: 80, class: "flow" }),
    text(Math.min(line, 336), 96, `GPU ${gpu} GB`, { "text-anchor": line > 200 ? "end" : "middle" }),
    h("rect", { x: 4, y: 110, width: 14, height: 14, rx: 3, class: "s1" }), text(24, 122, "Weights"),
    h("rect", { x: 4, y: 132, width: 14, height: 14, rx: 3, class: "s2" }), text(24, 144, "KV cache, all users"),
    text(4, 164, result.fits ? `✓ ${gb(result.memory)} fits` : `⚠ Problem: ${gb(result.memory)} does not fit`,
      { class: result.fits ? "strong" : "problem" }),
    result.fits ? null : text(4, 184, "Out of memory", { class: "problem" }));
}

function summaryCard(result, knobs) {
  const rows = [
    ["Time to first token", seconds(result.ttft)],
    ["Tokens per second, each user", whole(result.speed)],
    ["Time for the whole reply", seconds(result.ttft + result.decode)],
    ["Memory used", gb(result.memory)],
    [`Fits on ${knobs.gpu} GB?`, result.fits ? "✓ Yes" : "⚠ No"],
  ];
  return svg(rows.length * 34 + 12,
    box(4, 4, 332, rows.length * 34 + 4, result.fits ? "" : "problem"),
    rows.map(([label, value], i) => h("g", {},
      text(14, 28 + i * 34, label), text(326, 28 + i * 34, value, { "text-anchor": "end", class: "strong" }))));
}

const PRECISIONS = ["fp16", "int8", "int4"];

export default {
  id: "m0-inference",
  title: "Inference under the hood",
  real: "Real speeds depend on the GPU, the serving engine and the batch size. These numbers are rounded examples so you can see the shape of the trade-offs. This lab also lets one precision setting cover both weights and KV cache; real engines set them separately.",
  data: [DATA],
  knobs: [
    { id: "precision", label: "Precision", type: "select", default: "fp16",
      options: PRECISIONS.map((p) => ({ value: p, label: p })) },
    { id: "prompt", label: "Prompt length (tokens)", type: "select", default: 4000,
      options: [500, 4000, 32000].map((n) => ({ value: n, label: n.toLocaleString("en-IN") })) },
    { id: "users", label: "Users at the same time", type: "select", default: 1,
      options: [1, 8, 32].map((n) => ({ value: n, label: String(n) })) },
    { id: "cache", label: "KV cache", type: "toggle", default: true },
    { id: "gpu", label: "GPU memory", type: "select", default: 24,
      options: [24, 80].map((n) => ({ value: n, label: `${n} GB` })) },
  ],
  init: () => ({ flags: [] }),
  steps: [
    {
      id: "phases",
      title: "Two phases: prefill and decode",
      run: (state, knobs, data) => {
        const result = estimate(data[DATA], knobs);
        return { ...state, result, cached: estimate(data[DATA], { ...knobs, cache: true }), flags: flags(result) };
      },
      view: (state, knobs) => {
        const { result, cached } = state;
        const longest = result.ttft + result.decode;
        const notes = [];
        if (!knobs.cache) notes.push("⚠ Problem: no KV cache, so decode is far slower");
        if (result.ttft >= 5) notes.push(`⚠ Problem: ${seconds(result.ttft)} before the first word`);
        const top = knobs.cache ? 4 : 84;
        return svg(top + 72 + notes.length * 20,
          knobs.cache ? null : timeline(4, "With the KV cache", cached, longest),
          timeline(top, knobs.cache ? "Your settings" : "Your settings: no cache", result, longest),
          notes.map((n, i) => text(4, top + 84 + i * 20, n, { class: "problem" })));
      },
      text: (state, knobs, data) => ({
        what: `The ${knobs.prompt.toLocaleString("en-IN")}-token prompt takes ${seconds(state.result.ttft)}. Then ${data[DATA].outputTokens} tokens are written in ${seconds(state.result.decode)}.`,
        how: "Prefill processes the whole prompt in parallel. Decode writes one token at a time.",
        why: "Prefill sets the time to first token (TTFT). Decode sets the tokens per second.",
      }),
      table: (state) => ({ caption: "Time per phase", columns: ["Phase", "Time", "What it sets"],
        rows: [["Prefill", seconds(state.result.ttft), "Time to first token"],
          ["Decode", seconds(state.result.decode), `${whole(state.result.speed)} tokens per second`]] }),
    },
    {
      id: "cache",
      title: "Why the KV cache exists",
      run: (state) => state,
      view: (state, knobs) => svg(222, grid(4, "Without cache", false, !knobs.cache), grid(184, "With cache", true, knobs.cache)),
      text: () => ({
        what: "Each row is one decode step for the first 8 tokens. A filled square is a token whose keys and values are computed in that step.",
        how: "Without a cache, step n redoes all n earlier tokens: 1 + 2 + … + n. With it, each step adds one, so n in total.",
        why: "Without the cache every new token would be slower than the one before.",
      }),
      table: () => ({ caption: "Keys and values computed after n tokens", columns: ["Tokens n", "Without cache", "With cache"],
        rows: [8, 100, 1000].map((n) => [whole(n), whole((n * (n + 1)) / 2), whole(n)]) }),
    },
    {
      id: "memory",
      title: "The KV cache costs memory",
      run: (state) => state,
      view: (state, knobs) => memoryBar(state.result, knobs.gpu),
      text: (state, knobs, data) => {
        const { model, kvBytesPerValue, outputTokens } = data[DATA];
        return {
          what: knobs.cache
            ? `Each token keeps ${whole(state.result.perToken)} bytes. One user with ${(knobs.prompt + outputTokens).toLocaleString("en-IN")} tokens needs ${gb(state.result.kvPerUser)}.` + (knobs.users > 1 ? ` For ${knobs.users} users at once: ${gb(state.result.kv)}.` : "")
            : "The KV cache is off, so no keys and values are stored. The price is paid in time instead.",
          how: `2 (K and V) × ${model.layers} layers × ${model.kvHeads} KV heads × ${model.headSize} × ${kvBytesPerValue[knobs.precision]} bytes = ${whole(state.result.perToken)} bytes per token. Multiply by tokens and by users.`,
          why: "Weights are loaded once, but every user needs their own cache. That limits how many users fit.",
        };
      },
      table: (state, knobs) => ({ caption: "GPU memory", columns: ["Part", "Memory"],
        rows: [["Weights", gb(state.result.weights)], ["KV cache, one user", gb(state.result.kvPerUser)],
          [`KV cache, ${knobs.users} users`, gb(state.result.kv)], ["Total", gb(state.result.memory)], ["GPU", `${knobs.gpu} GB`]] }),
      ask: {
        prompt: "About how much cache does one user need for 4,000 tokens at fp16?",
        options: () => ["About 0.5 MB", "About 0.5 GB", "About 50 GB"],
        answer: () => 1,
        reveal: "131,072 bytes per token times 4,000 tokens is about 0.5 GB.",
      },
    },
    {
      id: "quantisation",
      title: "Quantisation",
      run: (state) => state,
      view: (state, knobs, data) => svg(196,
        text(4, 16, "Weight size of the 7B model", { class: "strong" }),
        PRECISIONS.map((p, i) => {
          const y = 30 + i * 54;
          const size = data[DATA].weightsGB[p];
          return h("g", {},
            text(4, y + 14, `${p === knobs.precision ? "✓ " : ""}${p}: ${size} GB`, p === knobs.precision ? { class: "strong" } : {}),
            h("rect", { x: 4, y: y + 22, width: (size / 14) * 328, height: 14, rx: 3, class: "s1" }),
            text(336, y + 14, `decode ×${data[DATA].decodeSpeedup[p]}`, { "text-anchor": "end" }));
        })),
      text: (state, knobs, data) => ({
        what: `At ${knobs.precision} the weights take ${data[DATA].weightsGB[knobs.precision]} GB. The table view also shows an example quality score.`,
        how: "Quantisation stores each number in fewer bits: 16, 8 or 4. Decode has to read the weights for every token.",
        why: "Fewer bytes means less memory and faster decode, for some loss of quality. Test on your own task.",
      }),
      table: (state, knobs, data) => ({ caption: "Illustrative trade-off", columns: ["Precision", "Weights", "Decode speed", "Example quality score"],
        rows: PRECISIONS.map((p) => [p, `${data[DATA].weightsGB[p]} GB`, `×${data[DATA].decodeSpeedup[p]}`, `${data[DATA].qualityScore[p]} of 100`]) }),
    },
    {
      id: "batching",
      title: "Batching many users",
      run: (state, knobs, data) => {
        const { batching, decodeSpeedup } = data[DATA];
        const rows = batching.map((b) => ({ users: b.users, total: b.totalTokensPerSecond * decodeSpeedup[knobs.precision] }));
        return { ...state, batching: rows.map((r) => ({ ...r, each: r.total / r.users })) };
      },
      view: (state) => line({
        x: state.batching.map((b) => `${b.users} user${b.users > 1 ? "s" : ""}`),
        series: [{ name: "All users, tok/s", values: state.batching.map((b) => Math.round(b.total)) },
          { name: "Each user, tok/s", values: state.batching.map((b) => Math.round(b.each)) }],
      }),
      text: (state, knobs) => {
        const now = state.batching.find((b) => b.users === knobs.users);
        return {
          what: `With ${knobs.users} at once, the GPU writes ${whole(now.total)} tokens per second in total, and each user sees ${whole(now.each)}.`,
          how: "Serving engines such as vLLM use continuous batching and paged KV memory to fit more users.",
          why: "Batching raises total throughput and lowers each user's speed. Pick the batch size from your latency target.",
        };
      },
      table: (state) => ({ caption: "Throughput by batch size", columns: ["Users", "Total tokens per second", "Each user"],
        rows: state.batching.map((b) => [String(b.users), whole(b.total), whole(b.each)]) }),
    },
    {
      id: "summary",
      title: "Put it together",
      run: (state) => state,
      view: (state, knobs) => summaryCard(state.result, knobs),
      text: (state, knobs) => ({
        what: `${knobs.precision}, ${knobs.prompt.toLocaleString("en-IN")}-token prompt, ${knobs.users} at once: first token in ${seconds(state.result.ttft)}, ${state.result.fits ? "and it fits" : "but it does not fit"} on ${knobs.gpu} GB.`,
        how: "Change one setting at a time and see which of the four numbers moves.",
        why: "This is the capacity question interviewers ask: what limits this service, memory or speed?",
      }),
      table: (state, knobs) => ({ caption: "Current settings", columns: ["Measure", "Value"],
        rows: [["Time to first token", seconds(state.result.ttft)], ["Tokens per second, each user", whole(state.result.speed)],
          ["Memory used", gb(state.result.memory)], ["Fits on the GPU", state.result.fits ? `Yes, ${knobs.gpu} GB` : `No, ${knobs.gpu} GB`]] }),
    },
  ],
  breaks: [
    {
      id: "kv-oom",
      title: "The GPU runs out of memory",
      setup: { prompt: 32000, users: 32, gpu: 80 },
      startStep: "memory",
      predict: { prompt: "32 users each send a 32,000-token prompt to an 80 GB GPU at fp16. The weights are only 14 GB. What happens?",
        options: ["It fits easily", "It runs out of memory", "It only gets a little slower"], answer: 1 },
      symptom: "Requests fail with an out-of-memory error, or wait in a queue.",
      cause: "The KV cache for 32 long conversations is about 135 GB, far more than the weights.",
      detect: "Watch KV cache use and queued requests, and load-test with your longest prompts.",
      fix: { setup: { precision: "int8" }, text: "Store the cache in int8, run fewer users per GPU, or shorten the context." },
      atlas: "infer-kv-oom",
    },
    {
      id: "no-kv-cache",
      title: "The KV cache is switched off",
      setup: { cache: false },
      startStep: "phases",
      predict: { prompt: "A home-made serving loop passes the whole text to the model for every new token. What happens to decode?",
        options: ["Nothing changes", "It gets slower with every token", "It gets faster"], answer: 1 },
      symptom: "The first word arrives normally, then the reply crawls, slower with every token.",
      cause: "Without the cache, keys and values for all earlier tokens are computed again at every step.",
      detect: "Time each token. A gap that keeps growing points to repeated work.",
      fix: { setup: { cache: true }, text: "Turn the cache on and pass only the new token each step." },
      atlas: "infer-no-kv-cache",
    },
    {
      id: "long-prompt-ttft",
      title: "A long prompt delays the first word",
      setup: { prompt: 32000 },
      startStep: "phases",
      predict: { prompt: "The prompt grows from 4,000 to 32,000 tokens. Prefill runs at 5,000 tokens per second. How long until the first word?",
        options: ["Still under 1 second", "About 6 seconds", "About 1 minute"], answer: 1 },
      symptom: "Users stare at an empty box for over six seconds.",
      cause: "The whole prompt must be processed before the first token can be written.",
      detect: "Log TTFT and prompt length for every request, and compare them.",
      fix: { setup: { prompt: 4000 }, text: "Send a shorter context, or use prompt caching so a repeated prefix is not processed again." },
      atlas: "infer-long-prompt",
    },
  ],
};
