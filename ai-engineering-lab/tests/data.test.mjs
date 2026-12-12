// The content data is complete and consistent (PLAN.md 12.1).
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { loadSims, readJson, exists } from "./helpers.mjs";
import { resolveKnobs, stepsOf } from "../src/lib/stepper.js";

const list = (dir) => readdirSync(new URL(`../${dir}`, import.meta.url));
const pages = readJson("pages.json").modules.flatMap((m) => m.pages.map((p) => ({ ...p, module: m.id })));
const loaded = await loadSims();
const sims = Object.fromEntries(loaded.map((s) => [s.name, s.def]));
const simData = Object.fromEntries(loaded.map((s) => [s.name, s.data]));
const simsOn = (slug) => [...readFileSync(new URL(`../content/${slug}.md`, import.meta.url), "utf8").matchAll(/^:::sim (\S+)/gm)].map((m) => m[1]);
const ready = (module) => pages.filter((p) => p.module === module).every((p) => p.status === "ready");
const MINIMUM = { m0: 10, m1: 13, m2: 15, m3: 15, m4: 17, m5: 14 };
const interviews = list("data/interview").filter((f) => /^m\d\.json$/.test(f)).map((f) => f.slice(0, 2));

test("every JSON file parses", () => {
  const walk = (dir) => list(dir).forEach((name) => (name.endsWith(".json") ? readJson(`${dir}/${name}`) : walk(`${dir}/${name}`)));
  walk("data");
  readJson("pages.json");
});

// A module's file is written in one task, so once it exists (or the module is ready) it must be complete.
test("interview entries have every field and meet the minimums", () => {
  for (const module of Object.keys(MINIMUM)) {
    if (!interviews.includes(module)) assert.ok(!ready(module), `${module} is ready but has no questions`);
  }
  const ids = [];
  for (const module of interviews) {
    const entries = readJson(`data/interview/${module}.json`);
    assert.ok(entries.length >= MINIMUM[module], `${module}: ${entries.length} questions`);
    for (const e of entries) {
      ids.push(e.id);
      for (const key of ["id", "page", "q", "short", "mistake", "sim"]) assert.ok(e[key], `${e.id}: ${key}`);
      assert.ok(["basic", "intermediate", "design", "debugging"].includes(e.level), `${e.id}: level`);
      assert.ok(e.points.length && e.followups.length && e.followups.every((f) => f.q && f.a), `${e.id}: points and followups`);
      assert.ok(pages.some((p) => p.slug === e.page && p.module === module), `${e.id}: page ${e.page}`);
      assert.match(readFileSync(new URL(`../content/${e.page}.md`, import.meta.url), "utf8"),
        new RegExp(`^:::interview ${module} page=${e.page}$`, "m"), `${e.id} is not shown on its page`);
    }
  }
  assert.equal(new Set(ids).size, ids.length, "question ids are unique");
});

test("every deep link points to a real sim, step and break on its page", () => {
  for (const module of interviews) {
    for (const e of readJson(`data/interview/${module}.json`)) {
      const [name, query = ""] = e.sim.split("?");
      const params = new URLSearchParams(query);
      assert.ok(sims[name], `${e.id}: no sim ${name}`);
      assert.ok(simsOn(e.page).includes(name), `${e.id}: ${name} is not on ${e.page}`);
      if (params.has("step")) assert.ok(Number(params.get("step")) >= 1 && Number(params.get("step")) <= stepsOf(sims[name], simData[name], resolveKnobs(sims[name], Object.fromEntries(params))).length, `${e.id}: step`);
      if (params.has("break")) assert.ok(sims[name].breaks.some((b) => b.id === params.get("break")), `${e.id}: break`);
    }
  }
});

test("every atlas id a break names exists, once the atlas is written", { skip: !exists("data/failures.json") }, () => {
  const atlas = new Set(readJson("data/failures.json").map((f) => f.id));
  for (const def of Object.values(sims)) for (const b of def.breaks || []) if (b.atlas) assert.ok(atlas.has(b.atlas), b.atlas);
});

test("glossary: at least 70 terms with unique ids and real cross-references", () => {
  const terms = readJson("data/glossary.json");
  const ids = new Set(terms.map((t) => t.id));
  assert.ok(terms.length >= 70);
  assert.equal(ids.size, terms.length);
  for (const t of terms) for (const see of t.seeAlso) assert.ok(ids.has(see), `${t.id} -> ${see}`);
});

test("flashcards: unique ids, 20 for M1, and 100 once M0 to M4 are ready", () => {
  const cards = readJson("data/flashcards.json");
  assert.equal(new Set(cards.map((c) => c.id)).size, cards.length);
  for (const c of cards) assert.ok(c.id && c.module && c.front && c.back, c.id);
  if (interviews.includes("m1")) assert.ok(cards.filter((c) => c.module === "m1").length >= 20);
  if (["m0", "m1", "m2", "m3", "m4"].every(ready)) assert.ok(cards.length >= 100);
});

test("code tabs are at most 25 lines", () => {
  for (const file of list("data/code")) {
    for (const [step, snippet] of Object.entries(readJson(`data/code/${file}`))) {
      assert.ok(snippet.title && snippet.code && snippet.requires, `${file} ${step}`);
      assert.ok(snippet.code.split("\n").length <= 25, `${file} ${step} is too long`);
    }
  }
});
