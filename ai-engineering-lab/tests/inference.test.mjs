import { test } from "node:test";
import assert from "node:assert/strict";
import def, { estimate, kvBytesPerToken } from "../src/sims/m0-inference.js";
import { resolveKnobs, stateAt } from "../src/lib/stepper.js";
import { readJson } from "./helpers.mjs";

const data = readJson("data/m0/inference.json");
const run = (setup) => estimate(data, resolveKnobs(def, setup));
const close = (actual, expected, within = 0.05) => assert.ok(Math.abs(actual - expected) <= within, `${actual} is not ${expected}`);

test("KV bytes per token follow the formula", () => {
  assert.equal(kvBytesPerToken(data.model, 2), 131072);
  assert.equal(run({}).perToken, 2 * 32 * 8 * 128 * 2);
});

test("the plan's memory figures", () => {
  close((131072 * 4000) / 1e9, 0.5);
  close((131072 * 4000 * 32) / 1e9, 17, 0.5);
  close(run({ users: 32 }).kv, (131072 * 4200 * 32) / 1e9);
  assert.deepEqual(["fp16", "int8", "int4"].map((precision) => run({ precision }).weights), [14, 7, 3.5]);
});

test("time to first token and decode speed", () => {
  close(run({ prompt: 32000 }).ttft, 6.4);
  assert.equal(run({}).speed, 40);
  close(run({ precision: "int4" }).speed, 88);
  close(run({ users: 32 }).each, 700 / 32);
  assert.ok(run({ cache: false }).decode > 20 * run({}).decode);
  assert.equal(run({ cache: false }).kv, 0);
});

test("each break shows its problem and its fix clears it", () => {
  const broken = Object.fromEntries(def.breaks.map((b) => [b.id, b]));
  const at = (id, fixed) => run({ ...broken[id].setup, ...(fixed ? broken[id].fix.setup : {}) });
  assert.equal(at("kv-oom").fits, false);
  assert.equal(at("kv-oom", true).fits, true);
  assert.ok(at("no-kv-cache").speed < 5);
  assert.equal(at("no-kv-cache", true).speed, 40);
  assert.ok(at("long-prompt-ttft").ttft > 6);
  assert.ok(at("long-prompt-ttft", true).ttft < 1);
  const state = stateAt(def, { "m0/inference.json": data }, resolveKnobs(def, broken["kv-oom"].setup), 0);
  assert.ok(state.flags.includes("oom"));
});
