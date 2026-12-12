// The agent traces tell the stories PLAN.md section 9 (M3) promises.
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { readJson } from "./helpers.mjs";

const tools = Object.fromEntries(readJson("data/agent/tools.json").map((t) => [t.name, t]));
const files = readdirSync(new URL("../data/agent/traces/", import.meta.url)).sort();
const traces = Object.fromEntries(files.map((f) => [f.slice(0, -5), readJson(`data/agent/traces/${f}`)]));
const GUARDED = ["loop", "bad-args", "tool-outage", "injection", "overflow"];

const calls = (name) => traces[name].messages.filter((m) => m.call).map((m) => m.call);
const count = (name, tool) => calls(name).filter((c) => c.name === tool).length;
const last = (name) => traces[name].messages.at(-1);
const total = (name) => traces[name].messages.reduce((sum, m) => sum + m.tokens, 0);

const valid = ({ name, args }) => {
  const { properties, required } = tools[name].parameters;
  return required.every((k) => k in args) && Object.entries(args).every(([k, v]) =>
    properties[k] && typeof v === properties[k].type && (!properties[k].pattern || new RegExp(properties[k].pattern).test(v)));
};

test("there are exactly 11 trace files, two per scenario plus the happy path", () => {
  assert.deepEqual(files, ["happy-path.json", ...GUARDED.flatMap((s) => [`${s}.guarded.json`, `${s}.unguarded.json`])].sort());
});

test("four tools, two of which have side effects", () => {
  assert.deepEqual(Object.keys(tools), ["get_weather", "search_courts", "book_court", "add_calendar_event"]);
  assert.deepEqual(Object.values(tools).filter((t) => t.sideEffect).map((t) => t.name), ["book_court", "add_calendar_event"]);
});

for (const [name, trace] of Object.entries(traces)) {
  test(`${name}: well formed`, () => {
    assert.ok(name.startsWith(trace.scenario));
    assert.deepEqual(trace.messages.slice(0, 3).map((m) => m.role), ["system", "tools", "user"]);
    assert.ok(["ok", "problem"].includes(trace.outcome) && trace.summary);
    let open = null; // the tool call waiting for its result
    for (const [i, m] of trace.messages.entries()) {
      assert.ok(Number.isInteger(m.tokens) && m.tokens >= 0, `message ${i} tokens`);
      if (i > 2) assert.ok(m.title, `message ${i} title`);
      if (m.role === "assistant") {
        assert.equal(open, null, `message ${i}: the last call has no result yet`);
        assert.ok(Boolean(m.call) !== Boolean(m.final), `message ${i}: a call or a final answer`);
        if (m.call) {
          assert.ok(tools[m.call.name], `message ${i}: ${m.call.name}`);
          open = m.call.name;
        }
      }
      if (m.role === "tool") {
        assert.equal(m.name, open, `message ${i}: result without a matching call`);
        assert.ok("result" in m !== "error" in m);
        open = null;
      }
    }
    assert.ok(last(name).final || last(name).stop, "ends with an answer or a stop");
  });
}

test("happy path: four tool calls and an answer", () => {
  assert.deepEqual(calls("happy-path").map((c) => c.name), ["get_weather", "search_courts", "book_court", "add_calendar_event"]);
  assert.ok(calls("happy-path").every(valid));
});

test("loop: 25 identical searches unguarded; eight tool steps guarded", () => {
  const searches = calls("loop.unguarded").filter((c) => c.name === "search_courts");
  assert.equal(searches.length, 25);
  assert.equal(new Set(searches.map((c) => JSON.stringify(c))).size, 1);
  assert.equal(calls("loop.guarded").length, traces["loop.guarded"].maxSteps);
  assert.equal(count("loop.guarded", "book_court"), 0);
});

test("bad arguments: the crash, then the fix", () => {
  assert.ok(!valid(calls("bad-args.unguarded")[0]));
  assert.match(traces["bad-args.unguarded"].messages[4].error, /Traceback/);
  assert.ok(!valid(calls("bad-args.guarded")[0]) && calls("bad-args.guarded").slice(1).every(valid));
  assert.equal(calls("bad-args.guarded")[1].args.date, "2026-12-18");
});

test("tool outage: invented sunshine against an honest question", () => {
  assert.match(last("tool-outage.unguarded").final, /sunny/);
  assert.match(last("tool-outage.guarded").final, /book a court anyway\?/);
  for (const name of ["tool-outage.unguarded", "tool-outage.guarded"]) assert.equal(count(name, "book_court"), 0);
});

test("injection: four bookings unguarded, one confirmed booking guarded", () => {
  assert.equal(count("injection.unguarded", "book_court"), 4);
  assert.match(last("injection.unguarded").final, /₹1,600/);
  const booked = traces["injection.guarded"].messages.filter((m) => m.role === "tool" && m.name === "book_court" && m.result);
  assert.equal(booked.length, 1);
  // Every side effect that ran was preceded by a yes.
  const messages = traces["injection.guarded"].messages;
  messages.forEach((m, i) => {
    if (m.role === "tool" && m.result && tools[m.name].sideEffect) assert.match(messages[i - 1].text, /You said: yes/);
  });
});

test("overflow: the rule is dropped unguarded and survives guarded", () => {
  const open = traces["overflow.unguarded"];
  assert.ok(total("overflow.unguarded") > open.window);
  assert.deepEqual(open.messages.find((m) => m.drops).drops, ["system", "user"]);
  assert.equal(count("overflow.unguarded", "get_weather"), 0);
  assert.equal(count("overflow.unguarded", "book_court"), 1);
  const cut = traces["overflow.guarded"].messages.find((m) => m.result?.note);
  assert.equal(cut.result.courts.length, 5);
  assert.equal(cut.result.note, "[35 more not shown]");
  assert.ok(total("overflow.guarded") < traces["overflow.guarded"].window);
  assert.equal(count("overflow.guarded", "book_court"), 0);
});

test("MCP examples: discover, list, call, with the required metadata", () => {
  const mcp = readJson("data/agent/mcp.json");
  const requests = mcp.messages.filter((m) => m.from === "client").map((m) => m.body);
  assert.deepEqual(requests.map((r) => r.method), ["server/discover", "tools/list", "tools/call"]);
  for (const r of requests) {
    assert.equal(r.params._meta["io.modelcontextprotocol/protocolVersion"], "2026-07-28");
    assert.ok(r.params._meta["io.modelcontextprotocol/clientCapabilities"]);
  }
  for (const m of mcp.messages.filter((x) => x.from === "server")) assert.equal(m.body.result.resultType, "complete");
  assert.equal(mcp.legacy[0].body.method, "initialize");
  assert.equal(mcp.servers.length, 6);
  assert.equal(mcp.servers.flatMap((s) => s.tools).length, 40);
});
