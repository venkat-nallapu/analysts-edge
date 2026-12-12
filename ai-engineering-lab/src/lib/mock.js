// The interview hub (filters and mock interview) and the flashcards page.
// Questions and cards come from the page itself, so only what the build included can appear.
import { h } from "./svg.js";

export const MOCK_SIZE = 10;
export const SECONDS = 120;
export const RATINGS = [["nailed", "Nailed it", 1], ["partly", "Partly", 0.5], ["missed", "Missed it", 0]];

/** Seen before and due today or earlier. */
export const isDue = (entry, today) => Boolean(entry?.due) && entry.due <= today;

export function shuffle(list, random = Math.random) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Due questions first (oldest first), then random others, `count` in all. */
export function pickQuestions(questions, saved, today, count = MOCK_SIZE, random = Math.random) {
  const due = questions.filter((q) => isDue(saved[q.id], today))
    .sort((a, b) => saved[a.id].due.localeCompare(saved[b.id].due));
  const rest = questions.filter((q) => !isDue(saved[q.id], today));
  return [...due, ...shuffle(rest, random)].slice(0, count);
}

/** Score per module and the three weakest topics. A topic is the page a question belongs to. */
export function summarize(results) {
  const value = Object.fromEntries(RATINGS.map(([key, , points]) => [key, points]));
  const group = (field, title) => {
    const groups = new Map();
    for (const r of results) {
      const g = groups.get(r[field]) || { key: r[field], title: r[title], score: 0, total: 0 };
      g.score += value[r.rating];
      g.total += 1;
      groups.set(r[field], g);
    }
    return [...groups.values()];
  };
  const weakest = group("page", "topic")
    .filter((t) => t.score < t.total)
    .sort((a, b) => a.score / a.total - b.score / b.total || b.total - a.total)
    .slice(0, 3);
  return { modules: group("module", "moduleTitle"), weakest };
}

/** New cards and due cards: reviews first (oldest first), then new ones shuffled. */
export function dueQueue(cards, saved, today, random = Math.random) {
  const reviews = cards.filter((c) => isDue(saved[c.id], today))
    .sort((a, b) => saved[a.id].due.localeCompare(saved[b.id].due));
  const unseen = cards.filter((c) => !saved[c.id]);
  return [...reviews, ...shuffle(unseen, random)];
}

const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

function button(label, onClick, attrs = {}) {
  const b = h("button", { type: "button", ...attrs }, label).toDOM();
  b.addEventListener("click", onClick);
  return b;
}

const el = (tag, attrs, ...children) => {
  const node = h(tag, attrs || {}).toDOM();
  node.append(...children.filter((c) => c !== null && c !== false));
  return node;
};

/** Filters for the question list, and the 10-question mock interview. */
export function initMock(mock, hub, { store, onRate = () => {} }) {
  const questions = [...hub.querySelectorAll("details.qa")].map((node) => ({
    node,
    id: node.id,
    module: node.closest("[data-module]").dataset.module,
    moduleTitle: node.closest("[data-module]").dataset.title,
    page: node.dataset.page,
    topic: node.dataset.topic,
    title: node.querySelector("summary").firstChild.textContent.trim(),
  }));

  // Filters.
  const filters = hub.querySelector(".filters");
  const shown = hub.querySelector("#hub-count");
  let level = "", dueOnly = false;
  function applyFilters() {
    const { qa } = store.get();
    const today = store.today();
    let n = 0;
    for (const q of questions) {
      const keep = (!level || q.node.dataset.level === level) && (!dueOnly || isDue(qa[q.id], today));
      q.node.hidden = !keep;
      if (keep) n++;
    }
    hub.querySelectorAll("section[data-module]").forEach((s) => { s.hidden = !s.querySelector("details.qa:not([hidden])"); });
    shown.textContent = dueOnly && !n ? "Nothing is due for review today." : `${n} of ${questions.length} questions shown`;
  }
  if (questions.length) {
    filters.hidden = false;
    filters.querySelectorAll("button[data-level-filter]").forEach((b) => b.addEventListener("click", () => {
      level = b.dataset.levelFilter;
      filters.querySelectorAll("button[data-level-filter]").forEach((x) => x.setAttribute("aria-pressed", x === b));
      applyFilters();
    }));
    const due = filters.querySelector("input");
    due.checked = false; // browsers may restore it on reload
    due.addEventListener("change", () => { dueOnly = due.checked; applyFilters(); });
    applyFilters();
  }

  // Mock interview.
  let ticking = 0;
  const stop = () => { clearInterval(ticking); ticking = 0; };

  function show(...children) {
    stop();
    mock.replaceChildren(...children);
    mock.querySelector("[tabindex]")?.focus();
  }

  function start(focus = false) {
    if (!questions.length) {
      mock.replaceChildren(el("p", null, "No questions are ready yet."));
      return;
    }
    const modules = [...new Map(questions.map((q) => [q.module, q.moduleTitle]))];
    const boxes = modules.map(([id, title]) => {
      const box = h("input", { type: "checkbox", value: id }).toDOM();
      box.checked = true;
      return el("label", null, box, ` ${title}`);
    });
    const timer = h("input", { type: "checkbox" }).toDOM();
    timer.checked = true;
    const status = el("p", { role: "status" });
    const go = button(`Start a ${MOCK_SIZE}-question mock`, () => {
      const chosen = new Set(boxes.map((l) => l.querySelector("input")).filter((b) => b.checked).map((b) => b.value));
      const pool = questions.filter((q) => chosen.has(q.module));
      if (!pool.length) {
        status.textContent = "Choose at least one module.";
        return;
      }
      ask({ list: pickQuestions(pool, store.get().qa, store.today()), at: 0, results: [], timer: timer.checked });
    }, { class: "primary" });
    mock.replaceChildren(
      el("p", null, "Due questions come first, then random ones. Answer out loud, then compare with the model answer."),
      el("fieldset", null, el("legend", null, "Modules"), ...boxes),
      el("p", null, el("label", null, timer, " 2-minute countdown")),
      el("p", null, go),
      status,
    );
    if (focus) go.focus();
  }

  function ask(run) {
    const q = run.list[run.at];
    const answer = el("div", { class: "answer" });
    const status = el("p", { class: "sr-only", role: "status" });
    const time = el("span", { class: "time" });
    const timerRow = el("p", { class: "timer" });
    let left = SECONDS;

    const tick = () => {
      left -= 1;
      time.textContent = clock(left);
      if (left > 0) return;
      stop();
      pause.remove();
      time.textContent = "Time is up";
      status.textContent = "Time is up. Finish your sentence, then check the model answer.";
    };
    const resume = () => { ticking = setInterval(tick, 1000); };
    const pause = button("Pause", () => {
      if (ticking) stop();
      else resume();
      pause.textContent = ticking ? "Pause" : "Resume";
    });
    const off = button("Turn timer off", () => {
      stop();
      run.timer = false;
      timerRow.remove();
    });
    time.textContent = clock(left);
    timerRow.append(time, " ", pause, " ", off);

    const reveal = button("Show model answer", () => {
      stop();
      timerRow.remove();
      // The page's own answer, without its summary line and rating buttons.
      for (const child of q.node.children) {
        if (!child.matches("summary, .rate")) answer.append(child.cloneNode(true));
      }
      const rate = el("div", { class: "rate" }, "How did you do? ",
        ...RATINGS.map(([rating, label]) => button(label, () => {
          store.rate(q.id, rating);
          onRate();
          run.results.push({ ...q, rating });
          run.at += 1;
          if (run.at < run.list.length) ask(run);
          else finish(run);
        })));
      reveal.replaceWith(rate);
      rate.querySelector("button").focus();
    }, { class: "primary" });

    show(
      el("p", { class: "meta" }, `Question ${run.at + 1} of ${run.list.length} · ${q.moduleTitle} · ${q.node.dataset.level}`),
      el("h3", { tabindex: "-1" }, q.title),
      el("p", null, "Answer out loud."),
      run.timer ? timerRow : null,
      status,
      answer,
      el("p", null, reveal),
      el("p", null, button("End mock", () => finish(run))),
    );
    if (run.timer) resume();
  }

  function finish(run) {
    const { modules, weakest } = summarize(run.results);
    const answered = run.results.length;
    show(
      el("h3", { tabindex: "-1" }, "Mock finished"),
      el("p", null, `You rated ${answered} of ${run.list.length} questions.`),
      answered ? el("ul", null, ...modules.map((m) => el("li", null, `${m.title}: ${m.score} of ${m.total}`))) : null,
      answered ? el("p", null, "Nailed it counts 1, Partly counts half.") : null,
      weakest.length ? el("p", null, el("strong", null, "Weakest topics")) : null,
      weakest.length ? el("ol", null, ...weakest.map((t) =>
        el("li", null, el("a", { href: `${t.key}.html` }, t.title), ` (${t.score} of ${t.total})`))) : null,
      el("p", null, button("New mock", () => start(true))),
    );
    if (!hub.querySelector("#hub-due:checked")) applyFilters();
  }

  start();
}

/** Spaced-repetition flashcards. Space flips, → "knew it" (or skip), ← "didn't know". */
export function initFlashcards(root, { store }) {
  const lists = [...root.querySelectorAll("section[data-deck]")];
  const cards = lists.flatMap((s) => [...s.querySelectorAll("[data-card]")].map((node) => ({
    id: node.dataset.card,
    deck: s.dataset.deck,
    title: s.dataset.title,
    front: node.querySelector("dt").textContent,
    back: node.querySelector("dd").textContent,
  })));
  if (!cards.length) return;

  const select = el("select", { id: "deck" },
    ...[["", "All cards"], ...lists.map((s) => [s.dataset.deck, s.dataset.title])]
      .map(([value, label]) => el("option", { value }, label)));
  const count = el("p", { class: "meta", role: "status" });
  const card = el("div", { class: "card", "aria-live": "polite" });
  const flip = button("Show answer", () => turn());
  const missed = button("← Didn't know", () => rate("missed"));
  const knew = button("Knew it →", () => rate("nailed"));
  const skip = button("Skip", () => next(queue.length));
  const list = root.querySelector(".cards");
  let queue = [], shown = false;

  const pool = () => cards.filter((c) => !select.value || c.deck === select.value);

  function paint() {
    const c = queue[0];
    count.textContent = c ? `${queue.length} to review today · ${c.title}` : "0 to review today";
    card.replaceChildren(...(c
      ? [el("p", { class: "front" }, c.front), shown ? el("p", { class: "back" }, c.back) : ""]
      : [el("p", null, el("strong", null, "Done for today.")),
        el("p", null, "Cards you knew come back after 1, 3, 7, 14 or 30 days.")]));
    flip.hidden = !c || shown;
    skip.hidden = !c || shown;
    missed.hidden = knew.hidden = !c || !shown;
  }
  function turn() {
    if (!queue.length || shown) return;
    shown = true;
    paint();
    knew.focus();
  }
  /** Drops the front card; `to` puts it back that far down the queue. */
  function next(to = null) {
    const c = queue.shift();
    if (!c) return;
    if (to !== null) queue.splice(Math.min(to, queue.length), 0, c);
    shown = false;
    paint();
    if (queue.length) flip.focus();
  }
  function rate(rating) {
    if (!queue.length || !shown) return;
    store.card(queue[0].id, rating);
    next(rating === "missed" ? 4 : null); // a missed card comes back a few cards later
  }
  const restart = () => {
    queue = dueQueue(pool(), store.get().cards, store.today());
    shown = false;
    paint();
  };

  select.addEventListener("change", restart);
  document.addEventListener("keydown", (e) => {
    if (e.target.closest("input, select, textarea") || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === " " && !e.target.closest("button, a, summary") && !shown && queue.length) { e.preventDefault(); turn(); }
    if (e.key === "ArrowRight" && queue.length) { e.preventDefault(); if (shown) rate("nailed"); else next(queue.length); }
    if (e.key === "ArrowLeft" && shown) { e.preventDefault(); rate("missed"); }
  });

  const player = el("div", { class: "player" },
    el("p", null, el("label", { for: "deck" }, "Deck "), select),
    count, card,
    el("p", { class: "controls" }, flip, missed, knew, skip),
    el("p", { class: "meta" }, "Keys: Space shows the answer, → knew it (or skip), ← didn't know."));
  const all = el("details", null, el("summary", null, `See all ${cards.length} cards as a list`));
  list.replaceWith(player, all);
  all.append(list);
  restart();
}
