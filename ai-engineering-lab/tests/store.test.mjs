import test from "node:test";
import assert from "node:assert/strict";
import { createStore, schedule, addDays, isoDate, moduleStats } from "../src/lib/store.js";

function fakeStorage() {
  const map = new Map();
  return {
    map,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}
const on = (y, m, d) => () => new Date(y, m - 1, d, 23, 30);

test("dates are local and roll over months and years", () => {
  assert.equal(isoDate(new Date(2026, 11, 31, 23, 59)), "2026-12-31");
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2028-02-28", 1), "2028-02-29");
});

test("Leitner: nailed climbs 1, 3, 7, 14, 30 days and stays in the top box", () => {
  let entry;
  const dues = [];
  for (let i = 0; i < 6; i++) {
    entry = schedule(entry, "nailed", "2026-12-01");
    dues.push(entry.due);
  }
  assert.deepEqual(dues, ["2026-12-02", "2026-12-04", "2026-12-08", "2026-12-15", "2026-12-31", "2026-12-31"]);
  assert.equal(entry.box, 5);
});

test("Leitner: partly keeps the box and is due tomorrow; missed goes to box 1, due today", () => {
  assert.deepEqual(schedule({ box: 3 }, "partly", "2026-12-12"), { box: 3, due: "2026-12-13" });
  assert.deepEqual(schedule(undefined, "partly", "2026-12-12"), { box: 1, due: "2026-12-13" });
  assert.deepEqual(schedule({ box: 4 }, "missed", "2026-12-12"), { box: 1, due: "2026-12-12" });
});

test("progress is saved under ael. keys and survives a new store", () => {
  const storage = fakeStorage();
  const store = createStore(storage, on(2026, 12, 12));
  store.markPage("m1-rag-query", true);
  store.sim("m1-query", 7, true);
  store.sim("m1-query", 2, false);
  store.rate("m1-q03", "partly");
  store.brk("m1-query/tiny-chunks", "fixed");
  store.setSetting("theme", "dark");
  store.setSetting("not-a-setting", "x");
  assert.ok([...storage.map.keys()].every((k) => k.startsWith("ael.")));
  assert.equal(storage.map.size, 2);

  const again = createStore(storage, on(2026, 12, 13)).get();
  assert.deepEqual(again.pages["m1-rag-query"], { done: true, at: "2026-12-12" });
  assert.deepEqual(again.sims["m1-query"], { maxStep: 7, finished: true });
  assert.deepEqual(again.qa["m1-q03"], { rating: "partly", at: "2026-12-12", box: 1, due: "2026-12-13" });
  store.setSetting("theme", "");
  assert.equal(store.setting("theme"), "");
});

test("export, reset, import restores everything", () => {
  const store = createStore(fakeStorage(), on(2026, 12, 12));
  store.markPage("a", true);
  store.card("embedding", "nailed");
  store.last("a", "#demo?step=2");
  const file = store.export();
  const before = store.get();
  store.reset();
  assert.deepEqual(store.get().pages, {});
  store.import(file);
  assert.deepEqual(store.get(), before);
});

test("import refuses anything that is not version 1 progress", () => {
  const store = createStore(fakeStorage());
  store.markPage("a", true);
  for (const bad of ["nonsense", "{}", '{"v":2}', '{"v":1,"pages":[]}', "null"]) {
    assert.throws(() => store.import(bad), /not a progress export/, bad);
  }
  assert.ok(store.get().pages.a, "old progress is untouched");
});

test("an unknown version is backed up, then reset", () => {
  const storage = fakeStorage();
  storage.setItem("ael.progress", '{"v":9,"keep":"me"}');
  const store = createStore(storage);
  assert.deepEqual(store.get().pages, {});
  assert.equal(storage.getItem("ael.progress.backup"), '{"v":9,"keep":"me"}');
  assert.equal(JSON.parse(storage.getItem("ael.progress")).v, 1);
});

test("storage that throws still works for this visit", () => {
  const broken = { getItem() { throw new Error("no"); }, setItem() { throw new Error("no"); }, removeItem() { throw new Error("no"); } };
  for (const store of [createStore(broken), createStore(null)]) {
    store.markPage("a", true);
    assert.ok(store.get().pages.a);
    store.setSetting("theme", "dark");
    assert.equal(store.setting("theme"), "");
    store.reset();
    assert.deepEqual(store.get().pages, {});
  }
});

test("module stats count only the module's own items", () => {
  const store = createStore(fakeStorage());
  store.markPage("p1", true);
  store.markPage("other", true);
  store.sim("s1", 3, true);
  store.brk("s1/x", "fixed");
  store.brk("s2/y", "fixed");
  store.rate("q1", "nailed");
  store.rate("q2", "missed");
  assert.deepEqual(moduleStats(store.get(), { pages: ["p1", "p2"], sims: ["s1"], qa: ["q1", "q2"] }),
    { pages: 1, sims: 1, breaks: 1, qa: 1 });
});
