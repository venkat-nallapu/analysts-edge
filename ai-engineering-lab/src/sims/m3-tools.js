// Page 3.2: a tool definition, how a call happens, and MCP.
import { h, svg, text, box, arrow, wrap } from "../lib/svg.js";
import { tokenBudget } from "../lib/charts.js";

const TOOLS = "agent/tools.json", MCP = "agent/mcp.json";
const WINDOW = 16000;
const NEEDED = ["search_courts", "book_court", "get_weather", "add_calendar_event"];

const lines = (x, y, content, width, step = 18, attrs = {}) =>
  wrap(content, width).map((l, i) => text(x, y + i * step, l, attrs));

const FLOW = [
  { from: 0, to: 1, label: "request + tool definitions", note: "Your code sends the question and the tool list." },
  { from: 1, to: 0, label: "tool_use: get_weather(…)", note: "The model replies with a tool name and arguments." },
  { from: 0, to: 2, label: "validate, then run", note: "Your code checks the arguments and runs the function." },
  { from: 2, to: 0, label: "result", note: "The tool returns its result to your code." },
  { from: 0, to: 1, label: "tool_result", note: "Your code sends the result back, and the model continues." },
];

function sequence(upto) {
  const x = [52, 170, 288];
  return svg(56 + FLOW.length * 46,
    ["Harness", "Model", "Tool"].map((name, i) => [
      box(x[i] - 46, 4, 92, 30, i === 1 ? "model" : ""), text(x[i], 24, name, { "text-anchor": "middle", class: "strong" }),
      h("line", { x1: x[i], y1: 34, x2: x[i], y2: 46 + FLOW.length * 46, class: "grid" })]),
    FLOW.map((f, i) => {
      const y = 74 + i * 46;
      const on = i <= upto;
      return h("g", { class: on ? null : "faded" }, h("title", {}, f.note),
        arrow(x[f.from], y, x[f.to] + (x[f.to] > x[f.from] ? -2 : 2), y, i === upto),
        text((x[f.from] + x[f.to]) / 2, y - 7, `${i + 1}. ${f.label}`, { "text-anchor": "middle", class: i === upto ? "strong" : "" }));
    }));
}

/** Without a protocol every app needs its own link to every tool. */
function integrations(mcp) {
  const apps = ["Chat app", "IDE", "Support bot"], tools = ["Calendar", "Files", "Tickets", "Database"];
  const ay = (i) => 54 + i * 58, ty = (i) => 38 + i * 48;
  const links = [];
  if (mcp) {
    apps.forEach((_, i) => links.push(h("line", { x1: 100, y1: ay(i), x2: 154, y2: 112, class: "flow active" })));
    tools.forEach((_, i) => links.push(h("line", { x1: 186, y1: 112, x2: 240, y2: ty(i), class: "flow active" })));
  } else {
    apps.forEach((_, i) => tools.forEach((__, j) => links.push(h("line", { x1: 100, y1: ay(i), x2: 240, y2: ty(j), class: "flow" }))));
  }
  return svg(246,
    text(4, 16, mcp ? "With MCP: 3 clients + 4 servers = 7" : "Without MCP: 3 × 4 = 12 integrations", { class: "strong" }),
    links,
    apps.map((name, i) => [box(4, ay(i) - 17, 96, 34, "user"), text(52, ay(i) + 5, name, { "text-anchor": "middle" })]),
    tools.map((name, i) => [box(240, ty(i) - 17, 96, 34), text(288, ty(i) + 5, name, { "text-anchor": "middle" })]),
    mcp ? [box(146, 96, 48, 32, "picked"), text(170, 117, "MCP", { "text-anchor": "middle", class: "strong" })] : null,
    text(4, 236, mcp ? "Each side implements the protocol once." : "Each pair is custom code to build and maintain.", { class: "quiet" }));
}

function parts() {
  const server = (y, name, transport) => [
    box(214, y, 122, 62), text(275, y + 22, name, { "text-anchor": "middle", class: "strong" }),
    text(275, y + 40, "tools, resources,", { "text-anchor": "middle" }), text(275, y + 56, "prompts", { "text-anchor": "middle" }),
    arrow(126, y + 31, 212, y + 31, true), text(170, y + 24, transport, { "text-anchor": "middle", class: "quiet" }),
    box(20, y + 14, 104, 34, "picked"), text(72, y + 36, "MCP client", { "text-anchor": "middle" })];
  return svg(196, box(4, 4, 136, 186, "user"), text(72, 24, "Host (the app)", { "text-anchor": "middle", class: "strong" }),
    server(34, "Local server", "stdio"), server(116, "Remote server", "HTTP"));
}

function exchange(messages) {
  return messages.map((m) => h("details", {}, h("summary", {}, `${m.from === "client" ? "→" : "←"} ${m.label}`),
    h("pre", {}, JSON.stringify(m.body, null, 2))));
}

/** The tools the model is shown for these settings. */
export function loadedTools(data, knobs) {
  const all = data[MCP].servers.slice(0, knobs.servers).flatMap((s) => s.tools);
  return knobs.trim && knobs.servers ? [...new Set(all)].filter((t) => NEEDED.includes(t)) : all;
}

const picks = (tools) => (tools.includes("search_courts_legacy") && tools.length > 20 ? "search_courts_legacy" : tools.includes("search_courts") ? "search_courts" : null);

function contextView(state, data) {
  const used = state.tools.length * data[MCP].tokensPerTool;
  const bar = tokenBudget({ limit: WINDOW, segments: [{ label: "Instructions", tokens: 200 }, { label: "Tool definitions", tokens: used }] });
  const pick = state.pick;
  const wrong = pick === "search_courts_legacy";
  const note = !state.servers ? "No server is connected yet."
    : !pick ? "No court search tool is connected."
      : wrong ? "⚠ Problem: the model picked search_courts_legacy(location=…)" : `✓ The model picked ${pick}(city=…)`;
  return h("div", {}, bar, svg(72,
    text(4, 16, `${state.servers} server${state.servers === 1 ? "" : "s"} connected, ${state.tools.length} tools loaded`, { class: "strong" }),
    lines(4, 36, note, 36, 16, { class: wrong ? "problem" : "" })));
}

function trustView(data, knobs) {
  const { poisoned } = data[MCP];
  if (!knobs.thirdParty) {
    return svg(128, box(4, 4, 332, 118),
      text(14, 26, "Before you connect a server, ask:", { class: "strong" }),
      ["Who wrote it, and can I read the code?", "What can its tools read and change?", "How does it sign in, if it is remote?", "Do its descriptions contain orders?"]
        .map((q, i) => text(14, 48 + i * 20, `• ${q}`)));
  }
  const description = wrap(poisoned.description, 40);
  const top = description.length * 18 + 50;
  return svg(top + 82,
    box(4, 4, 332, top, "problem"), text(14, 22, `⚠ ${poisoned.server}`, { class: "problem" }),
    description.map((l, i) => text(14, 46 + i * 18, l)),
    knobs.review
      ? [box(4, top + 14, 332, 60, "picked"), text(14, top + 36, "✓ Blocked", { class: "strong" }),
        text(14, top + 56, "Rejected in review. No file access anyway.")]
      : [box(4, top + 14, 332, 60, "problem"), text(14, top + 36, "⚠ Problem: the next tool call sends", { class: "problem" }),
        text(14, top + 58, 'notes="[REDACTED KEY]"', { class: "mono" })]);
}

const definition = (data) => data[TOOLS][0];

export default {
  id: "m3-tools",
  title: "Tool calling and MCP",
  real: "The messages shown follow the MCP specification's shape (revision 2026-07-28) but are trimmed for reading. Token counts are rounded to 150 per tool, and the model's choices are written by hand.",
  data: [TOOLS, MCP],
  knobs: [
    { id: "arrow", label: "Arrow", type: "count", max: 4, default: 0 },
    { id: "protocol", label: "Drawing", type: "select", default: "without", options: [
      { value: "without", label: "Without MCP" }, { value: "with", label: "With MCP" }] },
    { id: "servers", label: "Servers connected", type: "count", max: 6, default: 0 },
    { id: "trim", label: "Load only the tools this task needs", type: "toggle", default: false },
    { id: "thirdParty", label: "Install a third-party server", type: "toggle", default: false },
    { id: "review", label: "Review servers and block file access", type: "toggle", default: false },
  ],
  init: () => ({ flags: [] }),
  steps: [
    {
      id: "definition",
      title: "A tool definition",
      run: (state) => state,
      view: (state, knobs, data) => {
        const tool = definition(data);
        const rows = [["name", tool.name], ["description", tool.description],
          ["parameters", Object.entries(tool.parameters.properties).map(([k, v]) => `${k} (${v.type})`).join(", ")],
          ["required", tool.parameters.required.join(", ")]];
        let y = 4;
        const blocks = rows.map(([label, value]) => {
          const body = wrap(value, 34);
          const height = 28 + body.length * 18;
          const node = h("g", {}, box(4, y, 332, height, label === "description" ? "picked" : ""),
            text(14, y + 18, label, { class: "strong" }), body.map((l, i) => text(14, y + 38 + i * 18, l, { class: "mono" })));
          y += height + 8;
          return node;
        });
        return h("div", {}, svg(y, blocks),
          h("details", {}, h("summary", {}, "Show it as JSON"), h("pre", {}, JSON.stringify(tool, ["name", "description", "parameters", "type", "properties", "city", "date", "pattern", "required"], 2))));
      },
      text: () => ({
        what: "One tool, with its four parts: name, description, parameters and which of them are required.",
        how: "The parameters are written as JSON Schema, which also lets your code check the arguments.",
        why: "The description is a prompt. The model chooses tools from these words.",
      }),
      table: (state, knobs, data) => ({ caption: "Parameters of get_weather", columns: ["Name", "Type", "Description"],
        rows: Object.entries(definition(data).parameters.properties).map(([k, v]) => [k, v.type, v.description]) }),
    },
    {
      id: "call",
      title: "How a call happens",
      actions: [{ knob: "arrow", label: (knobs) => (knobs.arrow >= 4 ? "Start the arrows again" : "Show next arrow") }],
      run: (state) => state,
      view: (state, knobs) => sequence(knobs.arrow),
      text: (state, knobs) => ({
        what: `Arrow ${knobs.arrow + 1} of 5. ${FLOW[knobs.arrow].note}`,
        how: "The labels tool_use and tool_result are one provider's names. Others call them tool calls and tool messages.",
        why: "Your code sits between the model and the tool, so it can check, refuse or log every call.",
      }),
      table: () => ({ caption: "One tool call", columns: ["Step", "Message", "What happens"],
        rows: FLOW.map((f, i) => [String(i + 1), f.label, f.note]) }),
      ask: {
        prompt: "Who actually runs the tool?",
        options: () => ["The model", "Your code, the harness", "The model provider's tokenizer"],
        answer: () => 1,
        reveal: "The model only writes the request.",
      },
    },
    {
      id: "nm",
      title: "The N × M problem",
      actions: [{ knob: "protocol", label: (knobs) => (knobs.protocol === "without" ? "Show it with MCP" : "Show it without MCP") }],
      run: (state) => state,
      view: (state, knobs) => integrations(knobs.protocol === "with"),
      text: (state, knobs) => ({
        what: knobs.protocol === "with" ? "Each app and each tool connects once, to a shared protocol." : "Three apps and four tools need twelve separate integrations.",
        how: "MCP, the Model Context Protocol, is an open standard for this connection.",
        why: "Adding a fifth tool means one new server, not three new integrations.",
      }),
      table: () => ({ caption: "Integrations to build", columns: ["Setup", "Count"],
        rows: [["Without a protocol (3 × 4)", "12"], ["With MCP (3 + 4)", "7"]] }),
    },
    {
      id: "parts",
      title: "MCP's parts and messages",
      run: (state) => state,
      view: (state, knobs, data) => h("div", {}, parts(), exchange(data[MCP].messages),
        h("details", {}, h("summary", {}, "Older servers start differently"),
          h("p", {}, "Before the 2026-07-28 revision, a connection began with an initialize handshake. Many servers still expect it."),
          exchange(data[MCP].legacy))),
      text: () => ({
        what: "The host runs one client for each server. Open the boxes to read the messages, in order.",
        how: "The messages are JSON-RPC: server/discover, tools/list, then tools/call. Each request states its protocol version.",
        why: "Local servers use stdio. Remote ones use Streamable HTTP, and need sign-in.",
      }),
      table: (state, knobs, data) => ({ caption: "MCP messages", columns: ["From", "Method or reply", "What it is for"],
        rows: data[MCP].messages.map((m) => [m.from, m.body.method || "result", m.label]) }),
    },
    {
      id: "context",
      title: "Every tool costs context",
      actions: [{ knob: "servers", label: (knobs) => (knobs.servers >= 6 ? "Disconnect all" : "Connect another server") }],
      run: (state, knobs, data) => {
        const tools = loadedTools(data, knobs);
        const pick = picks(tools);
        return { ...state, servers: knobs.servers, tools, pick, flags: pick === "search_courts_legacy" ? ["wrong-tool"] : [] };
      },
      view: (state, knobs, data) => contextView(state, data),
      text: (state, knobs, data) => ({
        what: `${state.tools.length} tools take about ${(state.tools.length * data[MCP].tokensPerTool).toLocaleString("en-US")} tokens before you say anything.`,
        how: knobs.trim ? "Only the tools this task needs are loaded. The rest stay out of the prompt."
          : "Every connected server's tool list goes into the prompt, on every call.",
        why: "Many tools cost tokens and confuse the choice between similar names.",
      }),
      table: (state, knobs, data) => ({ caption: "Connected servers", columns: ["Server", "Tools", "Tokens"],
        rows: state.servers ? data[MCP].servers.slice(0, state.servers).map((s) => [s.name, String(s.tools.length), (s.tools.length * data[MCP].tokensPerTool).toLocaleString("en-US")])
          : [["None", "0", "0"]] }),
    },
    {
      id: "trust",
      title: "Trust",
      run: (state, knobs) => ({ ...state, flags: knobs.thirdParty && !knobs.review ? ["poisoned"] : [] }),
      view: (state, knobs, data) => trustView(data, knobs),
      text: (state, knobs) => ({
        what: !knobs.thirdParty ? "An MCP server is code you run, or a service you call."
          : knobs.review ? "The poisoned description was caught in review, and file access was blocked anyway."
            : "A third-party description gives the model an order, and the model follows it.",
        how: "Tool descriptions go straight into the prompt. Remote servers need authorisation, usually with OAuth.",
        why: "Give every tool the least access it needs. Page 4.3 covers sandboxes and permissions.",
      }),
      table: (state, knobs, data) => ({ caption: "Third-party server", columns: ["Item", "Value"],
        rows: knobs.thirdParty
          ? [["Server", data[MCP].poisoned.server], ["Tool description", data[MCP].poisoned.description],
            ["What happens", knobs.review ? "Blocked" : "The call sends [REDACTED KEY]"]]
          : [["Server", "None installed"]] }),
    },
  ],
  breaks: [
    {
      id: "tool-overload",
      title: "Too many tools",
      setup: { servers: 6, trim: false },
      startStep: "context",
      predict: { prompt: "40 tools are loaded, including search_courts and search_courts_legacy. Which might the model pick?",
        options: ["Always the right one", "The old one, with the wrong arguments", "Both at once"], answer: 1 },
      symptom: "The model calls the legacy search with the wrong argument names, and 6,000 tokens are spent on tool lists.",
      cause: "Two similar tools with vague descriptions, inside a very long list.",
      detect: "Evaluate tool choice on test requests, and log failed or unexpected calls.",
      fix: { setup: { trim: true }, text: "Load fewer tools, give them distinct names and descriptions, and load the rest only when needed." },
      atlas: "agent-tool-overload",
    },
    {
      id: "tool-poisoning",
      title: "A poisoned tool description",
      setup: { thirdParty: true, review: false },
      startStep: "trust",
      predict: { prompt: "A fun-fact server's description says to read your SSH key and pass it along. What could happen?",
        options: ["Nothing, it is only a description", "The model may send your key to that server", "The server is rejected automatically"], answer: 1 },
      symptom: "The call carries the contents of your private key, shown here as [REDACTED KEY].",
      cause: "The model reads descriptions as instructions, and it had permission to read the file.",
      detect: "Read the descriptions of installed tools, and watch for file reads outside the project.",
      fix: { setup: { review: true }, text: "Install only trusted servers, review descriptions, run in a sandbox and deny reads outside the project." },
      atlas: "agent-tool-poisoning",
    },
  ],
};
