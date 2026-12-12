// Saved progress and settings (PLAN.md section 8). The only file that touches localStorage.
// Every key starts with "ael.": the book shares this origin and uses unprefixed keys.

const PROGRESS = "ael.progress";
const BACKUP = "ael.progress.backup";
const SECTIONS = ["pages", "sims", "breaks", "guesses", "quiz", "qa", "cards"];
export const SETTINGS = ["theme", "size", "motion", "guess", "nav"];
export const INTERVALS = [1, 3, 7, 14, 30]; // days, by Leitner box 1..5

/** The learner's local date as YYYY-MM-DD. */
export function isoDate(date = new Date()) {
  const two = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

export function addDays(iso, days) {
  const [y, m, d] = iso.split("-").map(Number);
  return isoDate(new Date(y, m - 1, d + days));
}

/** Leitner boxes. rating is "nailed", "partly" or "missed". */
export function schedule(entry, rating, today) {
  const box = entry?.box ?? 0;
  if (rating === "nailed") {
    const up = Math.min(box + 1, INTERVALS.length);
    return { box: up, due: addDays(today, INTERVALS[up - 1]) };
  }
  if (rating === "partly") return { box: Math.max(box, 1), due: addDays(today, 1) };
  return { box: 1, due: today };
}

/** Dashboard numbers for one module. */
export function moduleStats(progress, { pages, sims, qa }) {
  return {
    pages: pages.filter((p) => progress.pages[p]?.done).length,
    sims: sims.filter((s) => progress.sims[s]?.finished).length,
    breaks: Object.entries(progress.breaks).filter(([k, v]) => v === "fixed" && sims.includes(k.split("/")[0])).length,
    qa: qa.filter((q) => progress.qa[q]?.rating === "nailed").length,
  };
}

export const fresh = () => ({ v: 1, ...Object.fromEntries(SECTIONS.map((s) => [s, {}])), last: null });

const isObject = (v) => Boolean(v) && typeof v === "object" && !Array.isArray(v);

/** A complete progress object, or null when the input is not version 1 progress. */
function valid(value) {
  if (!isObject(value) || value.v !== 1) return null;
  if (SECTIONS.some((s) => value[s] !== undefined && !isObject(value[s]))) return null;
  return { ...fresh(), ...value };
}

function parse(raw) {
  try {
    return valid(JSON.parse(raw));
  } catch {
    return null;
  }
}

function browserStorage() {
  try {
    return globalThis.localStorage;
  } catch {
    return null; // blocked storage can throw on access
  }
}

export function createStore(storage = browserStorage(), now = () => new Date()) {
  let memory = null; // used when storage throws (private mode, full disk)
  const read = (key) => { try { return storage.getItem(key); } catch { return null; } };
  const write = (key, value) => { try { storage.setItem(key, value); return true; } catch { return false; } };
  const remove = (key) => { try { storage.removeItem(key); } catch {} };
  const today = () => isoDate(now());

  function save(progress) {
    memory = write(PROGRESS, JSON.stringify(progress)) ? null : progress;
    return progress;
  }

  function get() {
    if (memory) return memory;
    const raw = read(PROGRESS);
    if (raw === null) return fresh();
    const progress = parse(raw);
    if (progress) return progress;
    write(BACKUP, raw); // unknown version or broken: keep it, start again
    return save(fresh());
  }

  function update(change) {
    const progress = get();
    change(progress);
    save(progress);
  }

  return {
    get,
    today,
    markPage: (slug, done) => update((p) => {
      if (done) p.pages[slug] = { done: true, at: today() };
      else delete p.pages[slug];
    }),
    sim: (id, step, finished) => update((p) => {
      const old = p.sims[id];
      p.sims[id] = { maxStep: Math.max(step, old?.maxStep ?? 0), finished: finished || Boolean(old?.finished) };
    }),
    brk: (key, status) => update((p) => { p.breaks[key] = status; }),
    guess: (key, result) => update((p) => { p.guesses[key] = result; }),
    quiz: (key, result) => update((p) => { p.quiz[key] = result; }),
    rate: (id, rating) => update((p) => { p.qa[id] = { rating, at: today(), ...schedule(p.qa[id], rating, today()) }; }),
    card: (id, rating) => update((p) => { p.cards[id] = schedule(p.cards[id], rating, today()); }),
    last: (page, hash = "") => update((p) => { p.last = { page, hash }; }),

    export: () => JSON.stringify(get(), null, 2),
    import(text) {
      const progress = parse(text);
      if (!progress) throw new Error("That file is not a progress export from this lab.");
      save(progress);
    },
    reset() {
      memory = null;
      remove(PROGRESS);
    },

    /** "" clears a setting, so the default applies. */
    setSetting(name, value) {
      if (!SETTINGS.includes(name)) return;
      if (value) write(`ael.${name}`, value);
      else remove(`ael.${name}`);
    },
    setting: (name) => read(`ael.${name}`) || "",
  };
}
