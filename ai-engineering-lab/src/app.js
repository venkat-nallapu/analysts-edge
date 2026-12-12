// The page shell: contents menu, settings, quizzes, and mounting simulations.
import { mountSim } from "./lib/stepper.js";
import { initQuizzes, copyButtons } from "./lib/quiz.js";
import { h } from "./lib/svg.js";
import { createStore, moduleStats } from "./lib/store.js";

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const root = document.documentElement;
const main = $("#main");
const store = createStore();
const page = document.body.dataset.page;

// Contents: a drop-down on phones, a sidebar you can hide on wider screens.
const menu = $("#menu");
const narrow = matchMedia("(max-width: 860px)");
const contentsShown = () => (narrow.matches ? document.body.classList.contains("open") : root.dataset.nav !== "hidden");
function showContents(show) {
  if (narrow.matches) document.body.classList.toggle("open", show);
  else if (show) delete root.dataset.nav;
  else root.dataset.nav = "hidden";
  menu.setAttribute("aria-expanded", show);
  if (!narrow.matches) store.setSetting("nav", show ? "" : "hidden");
}
menu.addEventListener("click", () => showContents(!contentsShown()));
narrow.addEventListener("change", () => menu.setAttribute("aria-expanded", contentsShown()));
menu.setAttribute("aria-expanded", contentsShown());

// Settings panel.
const aa = $("#aa"), settings = $("#settings");
function showSettings(open) {
  settings.hidden = !open;
  aa.setAttribute("aria-expanded", open);
}
function paintSettings() {
  $$("#settings [data-set]").forEach((group) => {
    const current = root.dataset[group.dataset.set] || "";
    group.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.v === current));
  });
}
aa.addEventListener("click", () => showSettings(settings.hidden));
$$("#settings [data-set] button").forEach((b) => b.addEventListener("click", () => {
  const key = b.parentElement.dataset.set;
  if (b.dataset.v) root.dataset[key] = b.dataset.v;
  else delete root.dataset[key];
  store.setSetting(key, b.dataset.v);
  paintSettings();
}));
document.addEventListener("click", (e) => {
  // The export link is created and clicked outside the panel.
  if (!settings.hidden && !e.target.closest("#settings, #aa, a[download]")) showSettings(false);
});
paintSettings();

// Search over page titles, headings, glossary terms and interview questions.
const search = $("#search"), results = $("#results"), count = $("#results-status");
let entries; // fetched on first use
function clearResults() {
  results.replaceChildren();
  count.textContent = "";
}
async function find() {
  entries ??= fetch("data/search.json").then((r) => {
    if (!r.ok) throw new Error(`search.json: ${r.status}`);
    return r.json();
  });
  let index;
  try {
    index = await entries;
  } catch (error) {
    console.error(error);
    entries = undefined;
    results.replaceChildren(h("p", {}, "Search couldn't load. Try refreshing.").toDOM());
    return;
  }
  const query = search.value.trim().toLowerCase();
  if (query.length < 2) return clearResults();
  const wanted = query.split(/\s+/);
  const rank = (e) => {
    const title = e.t.toLowerCase();
    if (!wanted.every((w) => `${title} ${e.x.toLowerCase()}`.includes(w))) return 0;
    if (title === query) return 4;
    if (title.startsWith(query)) return 3;
    return wanted.every((w) => title.includes(w)) ? 2 : 1;
  };
  const hits = index.map((e) => [rank(e), e]).filter(([r]) => r).sort((a, b) => b[0] - a[0]);
  results.replaceChildren(...hits.slice(0, 12).map(([, e]) =>
    h("a", { href: e.u }, e.t, h("small", {}, `${e.k} · ${e.x}`)).toDOM()));
  if (!hits.length) results.append(h("p", {}, "No matches").toDOM());
  count.textContent = hits.length ? `${Math.min(hits.length, 12)} results` : "No matches";
}
search.addEventListener("input", find);
search.addEventListener("focus", find);
results.addEventListener("click", (e) => { if (e.target.closest("a")) { search.value = ""; clearResults(); } });
document.addEventListener("click", (e) => { if (!e.target.closest("#search, #results")) clearResults(); });

document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === "k") { e.preventDefault(); search.focus(); }
  if (e.key !== "Escape") return;
  if (results.childElementCount || e.target === search) { search.value = ""; clearResults(); }
  if (!settings.hidden) { showSettings(false); aa.focus(); }
  if (narrow.matches && contentsShown()) { showContents(false); menu.focus(); }
});

// Export, import and reset.
const note = $("#settings-status");
const file = $("#import-file");
$("#export").addEventListener("click", () => {
  const url = URL.createObjectURL(new Blob([store.export()], { type: "application/json" }));
  const link = h("a", { href: url, download: "ai-engineering-lab-progress.json" }).toDOM();
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  note.textContent = "Progress file downloaded.";
});
$("#import").addEventListener("click", () => file.click());
file.addEventListener("change", async () => {
  if (!file.files[0]) return;
  try {
    store.import(await file.files[0].text());
    location.reload();
  } catch (error) {
    note.textContent = error.message;
  }
  file.value = "";
});
$("#reset").addEventListener("click", () => {
  if (!confirm("Reset all progress in this lab? This cannot be undone.")) return;
  store.reset();
  location.reload();
});

// Mark complete, and the ticks in the contents menu.
function paintDone() {
  const { pages } = store.get();
  $$("nav a[data-page]").forEach((a) => a.classList.toggle("read", Boolean(pages[a.dataset.page]?.done)));
  const button = $("#done");
  if (!button) return;
  const done = Boolean(pages[page]?.done);
  button.setAttribute("aria-pressed", done);
  button.textContent = done ? "✓ Completed" : "Mark complete";
}
$("#done")?.addEventListener("click", () => {
  store.markPage(page, !store.get().pages[page]?.done);
  paintDone();
});
paintDone();

// Self-rating under each interview question.
const painters = $$(".qa").map((qa) => {
  const rates = [...qa.querySelectorAll("button[data-rate]")];
  const paint = () => {
    const rating = store.get().qa[qa.id]?.rating;
    rates.forEach((b) => b.setAttribute("aria-pressed", b.dataset.rate === rating));
  };
  rates.forEach((b) => b.addEventListener("click", () => { store.rate(qa.id, b.dataset.rate); paint(); }));
  paint();
  return paint;
});

// The interview hub and the flashcards page load their script only when needed.
const mock = $("#mock"), cards = $("#flashdeck");
if (mock || cards) {
  import("./lib/mock.js").then(({ initMock, initFlashcards }) => {
    if (mock) initMock(mock, $(".hub"), { store, onRate: () => painters.forEach((paint) => paint()) });
    if (cards) initFlashcards(cards, { store });
  }).catch((error) => {
    console.error(error);
    (mock || cards).append(h("p", { class: "sim-error", role: "alert" }, "This couldn't start. Try refreshing.").toDOM());
  });
}

// Home: progress per module, and one link back to where you stopped.
const dashboard = $("#dashboard");
if (dashboard) {
  const progress = store.get();
  const list = (value) => (value ? value.split(" ") : []);
  $$("#dashboard .mod").forEach((mod) => {
    const ids = { pages: list(mod.dataset.pages), sims: list(mod.dataset.sims), qa: list(mod.dataset.qa) };
    for (const [name, count] of Object.entries(moduleStats(progress, ids))) {
      mod.querySelector(`[data-stat="${name}"]`).textContent = ids[name] ? `${count} / ${ids[name].length}` : count;
    }
  });
  const last = progress.last;
  const link = last && $$("nav a[data-page]").find((a) => a.dataset.page === last.page);
  if (link) {
    const title = link.firstChild.textContent.trim();
    const resume = h("a", { href: `${link.getAttribute("href")}${last.hash}` }, `Continue where you left off: ${title}`).toDOM();
    $("#continue").append(resume);
    $("#continue").hidden = false;
  }
} else {
  store.last(page, location.hash);
}

initQuizzes(main, (number, result) => store.quiz(`${page}#${number}`, result));
copyButtons(main);

$$(".sim[data-sim]").forEach(async (section) => {
  try {
    const { default: def } = await import(`./sims/${section.dataset.sim}.js`);
    await mountSim(section, def, { store });
  } catch (error) {
    console.error(error);
    section.append(h("p", { class: "sim-error", role: "alert" }, "This simulation couldn't start. Try refreshing.").toDOM());
  }
});
