import { test } from "node:test";
import assert from "node:assert/strict";
import { dueQueue, isDue, pickQuestions, summarize } from "../src/lib/mock.js";

const today = "2026-12-12";
const q = (id, page = "p1", module = "m1") => ({ id, page, topic: page, module, moduleTitle: module });

test("a question is due only if seen and its date has come", () => {
  assert.equal(isDue(undefined, today), false);
  assert.equal(isDue({ due: "2026-12-11" }, today), true);
  assert.equal(isDue({ due: today }, today), true);
  assert.equal(isDue({ due: "2026-12-13" }, today), false);
});

test("a mock takes due questions first, oldest first, without repeats", () => {
  const questions = Array.from({ length: 15 }, (_, i) => q(`q${i}`));
  const saved = { q7: { due: today }, q12: { due: "2026-12-01" }, q3: { due: "2027-01-01" } };
  const picked = pickQuestions(questions, saved, today, 10);
  assert.deepEqual(picked.slice(0, 2).map((x) => x.id), ["q12", "q7"]);
  assert.equal(picked.length, 10);
  assert.equal(new Set(picked).size, 10);
  assert.equal(pickQuestions(questions.slice(0, 4), {}, today).length, 4);
});

test("scores per module and the three weakest topics", () => {
  const results = [
    { ...q("a", "p1"), rating: "nailed" },
    { ...q("b", "p2"), rating: "missed" },
    { ...q("c", "p3"), rating: "partly" },
    { ...q("d", "p4"), rating: "partly" },
    { ...q("e", "p4"), rating: "missed" },
    { ...q("f", "p5", "m2"), rating: "partly" },
  ];
  const { modules, weakest } = summarize(results);
  assert.deepEqual(modules.map((m) => [m.key, m.score, m.total]), [["m1", 2, 5], ["m2", 0.5, 1]]);
  assert.deepEqual(weakest.map((t) => t.key), ["p2", "p4", "p3"]);
  assert.deepEqual(summarize([{ ...q("a"), rating: "nailed" }]).weakest, []);
});

test("the flashcard queue is due reviews, then unseen cards", () => {
  const cards = ["a", "b", "c", "d"].map((id) => ({ id }));
  const saved = { b: { due: today }, c: { due: "2026-12-10" }, d: { due: "2026-12-20" } };
  assert.deepEqual(dueQueue(cards, saved, today).map((c) => c.id), ["c", "b", "a"]);
});
