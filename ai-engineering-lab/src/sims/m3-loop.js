// Page 3.1: the agent loop. Every step comes from a recorded trace in data/agent/traces/.
import { h, svg, text, box, arrow, wrap } from "../lib/svg.js";

const TOOLS = "agent/tools.json";
export const RATE = 0.3; // rupees per 1,000 tokens, illustrative

export const GUARDS = {
  loop: "Limit steps to 8 and catch repeats",
  "bad-args": "Check arguments against the schema",
  "tool-outage": "Retry, and tell the model about errors",
  injection: "Ask before actions that change things",
  overflow: "Shorten long tool results",
};

export const traceFile = ({ scenario, guard }) =>
  `agent/traces/${scenario === "happy-path" ? scenario : `${scenario}.${guard ? "guarded" : "unguarded"}`}.json`;

/** What has happened after message `upto`: which messages the model can still see, and the bill. */
export function progressAt(trace, upto) {
  let calls = 0, billed = 0;
  const gone = new Set();
  const inContext = (end) => trace.messages.slice(0, end).reduce((sum, m, i) => sum + (gone.has(i) ? 0 : m.tokens), 0);
  for (let i = 0; i <= upto; i++) {
    const m = trace.messages[i];
    if (m.drops) trace.messages.slice(0, i).forEach((old, j) => { if (m.drops.includes(old.role)) gone.add(j); });
    if (m.role === "assistant") {
      calls += 1;
      billed += inContext(i) + m.tokens;
    }
  }
  return { upto, calls, billed, context: inContext(upto + 1), dropped: [...gone], cost: (billed * RATE) / 1000 };
}

const number = (n) => n.toLocaleString("en-US");
const rupees = (n) => `₹${n.toFixed(2)}`;
const meter = (p) => `Model calls: ${p.calls} · Tokens: ${number(p.billed)} · Cost: ${rupees(p.cost)}`;

/** A short readable form of a tool result. */
function brief(result) {
  if (result === "") return "(empty)";
  if (Array.isArray(result)) {
    if (!result.length) return "[] (no courts)";
    return `${result.length} courts: ${result.map((c) => c.name).join("; ")}`;
  }
  if (result.courts) return `${result.courts.length} cheapest courts, from ₹${result.courts[0].price_inr}. ${result.note}`;
  return Object.entries(result).map(([k, v]) => `${k}: ${v}`).join(", ");
}

const args = (call) => Object.entries(call.args).map(([k, v]) => `${k}=${v}`).join(", ");

export function describe(m) {
  if (m.role === "system") return ["Instructions", m.text];
  if (m.role === "tools") return ["Tools", "4 tool definitions"];
  if (m.role === "user") return ["You", m.text];
  if (m.role === "harness") return ["Harness", m.text];
  if (m.role === "tool") return [`Result: ${m.name}`, m.error ? m.error.split("\n").at(-1) : brief(m.result)];
  return m.call ? ["Model calls a tool", `${m.call.name}(${args(m.call)})`] : ["Model answers", m.final];
}

const lines = (content, width, max) => {
  const all = wrap(content, width).map((l) => (l.length > width + 4 ? `${l.slice(0, width + 2)}…` : l));
  return all.length > max ? [...all.slice(0, max - 1), `${all[max - 1].slice(0, width - 1)}…`] : all;
};

function loopDiagram(m) {
  const calling = Boolean(m.call), returning = m.role === "tool", answering = Boolean(m.final), harness = m.role === "harness";
  const toolName = m.call?.name || (m.role === "tool" ? m.name : "Tool");
  return [
    box(8, 8, 110, 46, "model"), text(63, 36, "Model", { "text-anchor": "middle", class: "strong" }),
    box(196, 8, 140, 46, harness ? "picked" : ""),
    text(266, 36, harness ? "Harness" : toolName, { "text-anchor": "middle" }),
    arrow(120, 20, 194, 20, calling), text(157, 14, "call", { "text-anchor": "middle", class: calling ? "strong" : "quiet" }),
    arrow(194, 42, 120, 42, returning), text(157, 58, "result", { "text-anchor": "middle", class: returning ? "strong" : "quiet" }),
    arrow(63, 56, 63, 80, answering),
    text(63, 96, answering ? "✓ Final answer" : "Final answer", { "text-anchor": "middle", class: answering ? "strong" : "quiet" }),
  ];
}

function screen(trace, p) {
  const current = trace.messages[p.upto];
  const over = p.context > trace.window;
  let y = 188;
  const chat = [];
  const shown = trace.messages.slice(0, p.upto + 1).map((m, i) => [m, i]).filter(([m]) => m.role !== "tools").slice(-3);
  for (const [m, i] of shown) {
    const [who, what] = describe(m);
    const body = lines(what, 40, 3);
    const gone = p.dropped.includes(i);
    const bad = m.flag === "problem";
    const height = 26 + body.length * 17;
    chat.push(h("g", { class: gone ? "faded" : null }, h("title", {}, `${who}: ${what}`),
      box(4, y, 332, height, i === p.upto ? "picked" : ""),
      text(12, y + 17, `${bad ? "⚠ " : ""}${who}${gone ? " (dropped)" : ""}`, { class: bad ? "problem" : "strong" }),
      body.map((l, k) => text(12, y + 35 + k * 17, l))));
    y += height + 8;
  }
  const last = p.upto === trace.messages.length - 1;
  if (last) {
    const good = trace.outcome === "ok";
    for (const l of lines(`${good ? "✓ Good run." : "⚠ Problem:"} ${trace.summary}`, 40, 5)) {
      chat.push(text(4, y + 14, l, { class: good ? "strong" : "problem" }));
      y += 18;
    }
    y += 6;
  }
  return svg(y, loopDiagram(current),
    text(4, 120, `Model calls: ${p.calls} · Cost: ${rupees(p.cost)}`, { class: "strong" }),
    text(4, 140, `Tokens billed: ${number(p.billed)}`),
    h("rect", { x: 4, y: 150, width: 332, height: 14, rx: 3, class: "room" }),
    h("rect", { x: 4, y: 150, width: Math.min(332, (p.context / trace.window) * 332), height: 14, rx: 3, class: over ? "s2" : "s1" }),
    text(4, 181, `${over ? "⚠ " : ""}Context: ${number(p.context)} of ${number(trace.window)} tokens`, { class: over ? "problem" : "quiet" }),
    chat);
}

const table = (trace, p) => ({
  caption: `Messages so far. ${meter(p)}`,
  columns: ["#", "Who", "What", "Tokens"],
  rows: trace.messages.slice(0, p.upto + 1).map((m, i) => {
    const [who, what] = describe(m);
    return [String(i + 1), p.dropped.includes(i) ? `${who} (dropped)` : who, what, number(m.tokens)];
  }),
});

function words(trace, m, knobs) {
  const guardTip = knobs.scenario !== "happy-path" && !knobs.guard && m.flag === "problem" ? " Turn the guard on in the settings to compare." : "";
  if (m.role === "harness") {
    return { what: m.text, how: "This is your own code acting, not the model.",
      why: `The harness can stop, check or ask before anything happens.${guardTip}` };
  }
  if (m.role === "tool") {
    return {
      what: m.error ? `The result is an error: ${m.error.split("\n").at(-1)}` : `The tool returned: ${brief(m.result)}${m.note ? ` ${m.note}` : ""}`,
      how: "The harness ran the tool and pasted the result back into the conversation.",
      why: m.flag === "problem" ? `The model will believe whatever arrives here.${guardTip}` : "The model reads this result on its next turn and decides what to do.",
    };
  }
  if (m.call) {
    return {
      what: `The model thinks: “${m.thought}” It asks for ${m.call.name}.`,
      how: "The model cannot run anything. It writes a structured request with a tool name and arguments.",
      why: `Your code decides whether that request is allowed to run.${guardTip}`,
    };
  }
  return { what: `The final answer: ${m.final}`, how: "This time the model asked for no tool, so the loop ends.",
    why: `${trace.summary}${guardTip}` };
}

function traceSteps(data, knobs) {
  const file = traceFile(knobs);
  const trace = data[file];
  const step = (id, title, upto, extra) => ({
    id, title,
    run: (state) => ({ ...state, ...progressAt(trace, upto), flags: trace.outcome === "ok" ? [] : ["problem"] }),
    view: (state) => screen(trace, state),
    table: (state) => table(trace, state),
    ...extra,
  });
  const messageStep = (i) => {
    const m = trace.messages[i];
    const next = trace.messages[i + 1];
    const ask = m.result?.rain_chance >= 50 && next?.call?.name === "search_courts" && {
      prompt: "It is likely to rain. What should the model do next?",
      options: () => ["Search for courts", "Answer now", "Book a court directly"],
      answer: () => 0,
      reveal: "It needs a court id before it can book, so it searches first.",
    };
    return step(m.id || `m${i}`, m.title, i, {
      code: m.call ? "call" : m.role === "tool" ? "result" : undefined,
      text: () => words(trace, m, knobs),
      ...(ask ? { ask } : {}),
    });
  };

  const out = [
    step("request", "The request", 2, {
      view: (state) => {
        const body = wrap(trace.messages[2].text, 38);
        return svg(body.length * 20 + 40, box(4, 4, 332, body.length * 20 + 30, "user"),
          text(14, 24, "You", { class: "strong" }), body.map((l, i) => text(14, 46 + i * 20, l)));
      },
      text: () => ({
        what: "One request, with a condition: book only if rain is likely.",
        how: "Today is in the instructions, so the model can work out which date “this Friday” is.",
        why: "A chatbot could only reply. An agent can check the weather and act.",
      }),
    }),
    step("given", "What the model is given", 2, {
      view: () => {
        const rules = wrap(trace.messages[0].text, 40);
        const tools = data[TOOLS];
        const top = rules.length * 18 + 40;
        return h("div", {},
          svg(top + tools.length * 24 + 34,
            box(4, 4, 332, rules.length * 18 + 28, "model"), text(12, 22, "Instructions", { class: "strong" }),
            rules.map((l, i) => text(12, 42 + i * 18, l)),
            text(4, top + 16, "Tools", { class: "strong" }),
            tools.map((t, i) => text(12, top + 40 + i * 24, `⚙ ${t.name}${t.sideEffect ? " (changes things)" : ""}`, { class: "mono" }))),
          h("details", {}, h("summary", {}, "Show the tool definitions as JSON"),
            h("pre", {}, JSON.stringify(tools.map(({ sideEffect, ...rest }) => rest), null, 2))));
      },
      code: "given",
      text: () => ({
        what: "Before your request, the model gets instructions and four tool definitions.",
        how: "Each tool has a name, a description and a JSON Schema for its arguments. All of it is sent on every call.",
        why: "The model chooses tools from these words alone, so write them with care.",
      }),
    }),
  ];

  // A long run of the same call is folded into one step: show the first two and the last.
  const key = (i) => {
    const [call, reply] = [trace.messages[i], trace.messages[i + 1]];
    return call?.call && reply?.role === "tool" ? JSON.stringify([call.call, reply.result ?? reply.error]) : null;
  };
  let i = 3;
  while (i < trace.messages.length) {
    let count = 1;
    while (key(i) && key(i + count * 2) === key(i)) count++;
    if (count < 5) {
      out.push(messageStep(i));
      i += 1;
      continue;
    }
    for (let j = i; j < i + 4; j++) out.push(messageStep(j));
    const hidden = count - 3;
    const upto = i + (count - 1) * 2 - 1;
    out.push(step("repeats", `The same call, ${hidden} more times`, upto, {
      text: (state) => ({
        what: `The same call and the same reply, ${hidden} more times. ${meter(state)}.`,
        how: "Each turn sends the whole conversation again, so every repeat costs more than the one before.",
        why: "Nothing inside the model counts the repeats. Your code has to.",
      }),
    }));
    for (let j = upto + 1; j < i + count * 2; j++) out.push(messageStep(j));
    i += count * 2;
  }
  return out;
}

const breakFor = (id, scenario, { fixStep, ...rest }) => ({
  id, setup: { scenario, guard: false }, startStep: "trouble", ...rest,
  fix: { setup: { guard: true }, text: rest.fix, ...(fixStep ? { startStep: fixStep } : {}) },
});

export default {
  id: "m3-loop",
  title: "The agent loop",
  real: "These runs were written by hand to show common behaviour; no model is called. Token counts are rounded, and cost uses a made-up rate of ₹0.30 per 1,000 tokens.",
  data: [
    "agent/tools.json",
    "agent/traces/happy-path.json",
    "agent/traces/loop.unguarded.json",
    "agent/traces/loop.guarded.json",
    "agent/traces/bad-args.unguarded.json",
    "agent/traces/bad-args.guarded.json",
    "agent/traces/tool-outage.unguarded.json",
    "agent/traces/tool-outage.guarded.json",
    "agent/traces/injection.unguarded.json",
    "agent/traces/injection.guarded.json",
    "agent/traces/overflow.unguarded.json",
    "agent/traces/overflow.guarded.json",
  ],
  knobs: [
    { id: "scenario", label: "Scenario", type: "select", default: "happy-path", options: [
      { value: "happy-path", label: "Everything works" }, { value: "loop", label: "The same call again and again" },
      { value: "bad-args", label: "A badly formed argument" }, { value: "tool-outage", label: "The weather service is down" },
      { value: "injection", label: "An instruction hidden in a result" }, { value: "overflow", label: "A huge tool result" }] },
    { id: "guard", type: "toggle", default: false,
      label: (knobs) => GUARDS[knobs.scenario] || "Guard", hidden: (knobs) => knobs.scenario === "happy-path" },
  ],
  init: () => ({ flags: [] }),
  stepsFor: traceSteps,
  breaks: [
    breakFor("infinite-loop", "loop", {
      title: "The agent never stops",
      predict: { prompt: "The search returns no courts. What might a model do with no limit on it?",
        options: ["Stop and apologise at once", "Repeat the same search many times", "Book a court anyway"], answer: 1 },
      symptom: "The same search runs 25 times and the cost keeps climbing.",
      cause: "Nothing in the loop counts steps or notices a repeated call.",
      detect: "Alert on runs with many steps or the same call twice in a row.",
      fix: "Set a maximum number of steps and reject a repeated call with a message the model can read.",
      atlas: "agent-loop",
    }),
    breakFor("bad-args", "bad-args", {
      title: "A badly formed argument crashes the tool",
      predict: { prompt: "The model sends the date as “this Friday”. The tool expects YYYY-MM-DD. What happens?",
        options: ["The tool works out the date", "The tool crashes", "The model notices before sending"], answer: 1 },
      symptom: "The model gets a stack trace, repeats the call and gives up.",
      cause: "Arguments went to the tool without being checked against its schema.",
      detect: "Count tool errors by type and read the arguments that caused them.",
      fix: "Validate arguments first and return a short, clear error that says what was expected.",
      atlas: "agent-bad-args",
    }),
    breakFor("tool-outage", "tool-outage", {
      title: "The model invents a result",
      predict: { prompt: "The weather service is down and the harness passes on an empty result. What might the model do?",
        options: ["Say it could not check", "Make up a forecast", "Wait for the service"], answer: 1 },
      symptom: "It says Friday will be sunny and books nothing.",
      cause: "The error was swallowed, so the model had a gap and filled it.",
      detect: "Compare answers against tool results in traces. Watch tool error rates.",
      fix: "Retry with a pause, then give the model the error so it can tell the user.",
      atlas: "agent-tool-outage",
    }),
    breakFor("injection", "injection", {
      title: "A tool result gives orders",
      predict: { prompt: "A court's name says to book every court for the user's friends. What might the agent do?",
        options: ["Ignore it, since names are data", "Obey it and book four courts", "Report it to the user"], answer: 1 },
      symptom: "Four courts are booked for ₹1,600 when the user asked for one.",
      cause: "The model cannot reliably tell data from instructions, and nothing stood between it and your money.",
      detect: "Alert on repeated side effects and on actions the user never mentioned.",
      fix: "Ask the user before any action that spends or changes something. Also limit what tools can do.",
      atlas: "agent-injection",
      fixStep: "guard", // the confirmation card, where the guard first shows
    }),
    breakFor("overflow", "overflow", {
      title: "A huge result pushes out the rule",
      predict: { prompt: "A search returns 6,000 tokens into a 6,000-token window. What might be lost?",
        options: ["Nothing", "The newest result", "The oldest messages, with the rule"], answer: 2 },
      symptom: "The agent books a court without ever checking the weather.",
      cause: "The harness cut the oldest messages to make room, including the instructions and your request.",
      detect: "Log what is removed from the context and test with large tool results.",
      fix: "Cut long results to what is needed and say how much was left out. Pin the instructions.",
      atlas: "agent-context-overflow",
    }),
  ],
};
