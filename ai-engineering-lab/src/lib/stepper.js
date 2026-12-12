// The simulation engine (PLAN.md section 6). Pure logic first, then the DOM part.
import { h } from "./svg.js";
import { tableNode } from "./table.js";
import { predict, copyButtons } from "./quiz.js";

// ---------- pure logic (also imported by the Node tests) ----------

/** "#m1-query?step=4&topK=1&break=x" -> {id, step, break, knobs}. Step is 1-based. */
export function parseHash(str) {
  const match = /^#?([a-z0-9][a-z0-9-]*)(?:\?(.*))?$/i.exec(str || "");
  if (!match) return null;
  const out = { id: match[1], step: null, break: null, knobs: {} };
  for (const [key, value] of new URLSearchParams(match[2] || "")) {
    if (key === "step") out.step = Number.isInteger(Number(value)) ? Number(value) : null;
    else if (key === "break") out.break = value;
    else out.knobs[key] = value;
  }
  return out;
}

export function formatHash({ id, step = null, break: broken = null, knobs = {} }) {
  const params = new URLSearchParams();
  if (step !== null) params.set("step", step);
  for (const [key, value] of Object.entries(knobs)) params.set(key, value);
  if (broken) params.set("break", broken);
  const query = params.toString();
  return `#${id}${query ? `?${query}` : ""}`;
}

/** The value an action button moves a knob to: the next count or option, then round again. */
export function nextValue(knob, current) {
  if (knob.type === "count") return current >= knob.max ? 0 : current + 1;
  if (knob.type === "toggle") return !current;
  const at = knob.options.findIndex((o) => o.value === current);
  return knob.options[(at + 1) % knob.options.length].value;
}

/** Every knob of the sim, in order, with bad or missing values replaced by the default. */
export function resolveKnobs(def, raw = {}) {
  const out = {};
  for (const knob of def.knobs || []) {
    const value = raw[knob.id];
    let good;
    if (value !== undefined) {
      if (knob.type === "select") good = knob.options.find((o) => String(o.value) === String(value))?.value;
      else if (knob.type === "range") {
        const n = Number(value);
        const steps = (n - knob.min) / (knob.step || 1); // must land on a slider stop
        if (value !== "" && n >= knob.min && n <= knob.max && Math.abs(steps - Math.round(steps)) < 1e-9) good = n;
      } else if (knob.type === "count") {
        const n = Number(value);
        if (Number.isInteger(n) && n >= 0 && n <= knob.max) good = n;
      } else if (knob.type === "text") good = String(value).slice(0, knob.maxLength || 120);
      else if (knob.type === "toggle" && ["true", "false"].includes(String(value))) good = String(value) === "true";
    }
    out[knob.id] = good === undefined ? knob.default : good;
  }
  return out;
}

/** A sim's steps are fixed, or built by stepsFor() when they depend on the settings. */
export const stepsOf = (def, data, knobs) => (def.stepsFor ? def.stepsFor(data, knobs) : def.steps);
export const stepIndex = (steps, id) => steps.findIndex((s) => s.id === id);

/** What a hash means for this sim, or null when it is about something else. */
export function resolveHash(def, str, data) {
  const hash = parseHash(str);
  if (!hash || hash.id !== def.id) return null;
  const broken = (def.breaks || []).find((b) => b.id === hash.break) || null;
  const knobs = resolveKnobs(def, { ...broken?.setup, ...hash.knobs });
  const steps = stepsOf(def, data, knobs);
  const wanted = hash.step ?? (broken ? stepIndex(steps, broken.startStep) + 1 : 1);
  return {
    knobs,
    step: Math.min(Math.max(wanted, 1), steps.length),
    break: broken?.id ?? null,
  };
}

const CACHE_SIZE = 50;
const caches = new WeakMap(); // def -> WeakMap(data -> Map(key -> state))

/** State after step i (0-based): init, then every step's run up to and including i. Memoised. */
export function stateAt(def, data, knobs, i) {
  if (!caches.has(def)) caches.set(def, new WeakMap());
  const byData = caches.get(def);
  if (!byData.has(data)) byData.set(data, new Map());
  const cache = byData.get(data);
  const key = `${JSON.stringify(knobs)}|${i}`;
  if (cache.has(key)) {
    const hit = cache.get(key);
    cache.delete(key); // move to the young end
    cache.set(key, hit);
    return hit;
  }
  const before = i === 0 ? def.init(data, knobs) : stateAt(def, data, knobs, i - 1);
  const state = stepsOf(def, data, knobs)[i].run(before, knobs, data);
  cache.set(key, state);
  if (cache.size > CACHE_SIZE) cache.delete(cache.keys().next().value);
  return state;
}

// ---------- DOM ----------

const PLAY_MS = 1500;
const el = (tag, attrs, ...children) => h(tag, attrs, ...children).toDOM();

export const motionAllowed = () =>
  document.documentElement.dataset.motion !== "off" && !matchMedia("(prefers-reduced-motion: reduce)").matches;

async function loadData(def) {
  return Object.fromEntries(await Promise.all((def.data || []).map(async (path) => {
    const response = await fetch(`data/${path}`);
    if (!response.ok) throw new Error(`data/${path}: ${response.status}`);
    return [path, await response.json()];
  })));
}

export async function mountSim(section, def, { store } = {}) {
  const templates = new Map([...section.querySelectorAll("template[data-code]")].map((t) => [t.dataset.code, t]));
  let data;
  try {
    data = await loadData(def);
  } catch (error) {
    console.error(error);
    section.append(el("p", { class: "sim-error", role: "alert" }, "This simulation couldn't load its data. Try refreshing."));
    return;
  }

  const name = def.id;
  let knobs = resolveKnobs(def);
  let index = 0;
  let broken = null; // active break id
  let asTable = false;
  let tab = "explain";
  let asking = false;
  let frame = 0;
  const guessed = new Set(); // "step|knobs" already offered in this visit
  const inputs = {};

  // ----- build the box once; render() only fills it -----
  const visual = el("div", { class: "sim-visual" });
  const description = el("p", { class: "sr-only", id: `${name}-desc` });
  const live = el("p", { class: "sr-only", "aria-live": "polite" });
  const explainButton = el("button", { "aria-pressed": "true" }, "Explanation");
  const codeButton = el("button", { "aria-pressed": "false" }, "Real code");
  const tableButton = el("button", { "aria-pressed": "false" }, "Show as table");
  const card = el("div", { class: "sim-card-body" });
  const playButton = el("button", { class: "sim-play" }, "▶ Play");
  const askBox = el("div", { class: "sim-ask", hidden: true });
  const back = el("button", {}, "◀ Back");
  const next = el("button", {}, "Next ▶");
  const restart = el("button", {}, "Restart");
  const status = el("span", { class: "sim-status" });
  const steps = () => stepsOf(def, data, knobs);
  let dots = [];
  let dotsFor = "";
  const dotList = el("ol", { class: "sim-dots" });
  /** One button per step, rebuilt only when the list of steps changes. */
  function buildDots(list) {
    const key = list.map((s) => s.title).join("|");
    if (key === dotsFor) return;
    dotsFor = key;
    dotList.replaceChildren();
    dots = list.map((step, i) => {
      const dot = el("button", { "aria-label": `Step ${i + 1}: ${step.title}`, title: step.title });
      const item = el("li", {});
      item.append(dot);
      dotList.append(item);
      dot.addEventListener("click", () => go(i));
      return dot;
    });
  }
  const tryBreak = el("button", {}, "Try a Break it scenario");
  const again = el("button", {}, "Restart");
  const done = el("div", { class: "sim-done", hidden: true });
  done.append(el("p", {}, h("strong", {}, "You finished this simulation.")));
  if (def.breaks?.length) done.append(tryBreak, " ");
  done.append(again);

  const settings = el("details", { class: "sim-settings" }, h("summary", {}, "Settings for this simulation"));
  const knobBox = el("div", { class: "knobs" });
  // A "count" knob has no control of its own: a step's action button moves it.
  for (const knob of def.knobs || []) if (knob.type !== "count") knobBox.append(knobControl(knob));

  // Buttons under the picture, shown on the step that lists them in `actions`.
  const actionBox = el("div", { class: "sim-actions" });
  const actions = (def.steps || []).flatMap((step) => (step.actions || []).map((action) => {
    const button = el("button", { hidden: true });
    button.addEventListener("click", () => {
      const knob = def.knobs.find((k) => k.id === action.knob);
      change(knob, nextValue(knob, knobs[knob.id]), () => `${button.textContent}: done.`);
    });
    actionBox.append(button);
    return { step: step.id, button, action };
  }));
  settings.append(knobBox);

  const tabs = el("div", { class: "sim-tabs" });
  tabs.append(explainButton, codeButton, tableButton);
  const side = el("div", { class: "sim-card" });
  side.append(tabs, card);
  const left = el("div", {});
  left.append(visual, playButton, actionBox);
  const body = el("div", { class: "sim-body" });
  body.append(left, side);
  const bar = el("div", { class: "sim-bar", role: "group", "aria-label": "Steps" });
  bar.append(back, status, next, restart, dotList);

  section.append(el("p", { class: "sim-title" }, def.title));
  if (knobBox.childElementCount) section.append(settings);
  section.append(body, description, askBox, bar, done,
    el("p", { class: "meta sim-real" }, h("strong", {}, "How real is this? "), def.real), live);

  function knobControl(knob) {
    const id = `${name}-${knob.id}`;
    const wrapper = el("div", { class: "knob" });
    const label = el("label", { for: id }, typeof knob.label === "function" ? knob.label({}) : knob.label);
    let input;
    const output = knob.type === "range" ? el("output", { for: id }) : null;
    if (knob.type === "select") {
      input = el("select", { id }, knob.options.map((o) => h("option", { value: o.value }, o.label)));
    } else if (knob.type === "range") {
      input = el("input", { id, type: "range", min: knob.min, max: knob.max, step: knob.step });
    } else if (knob.type === "text") {
      input = el("input", { id, type: "text", maxlength: knob.maxLength || 120, size: 32 });
    } else {
      input = el("input", { id, type: "checkbox" });
    }
    wrapper.append(label, input);
    if (output) wrapper.append(output);
    if (knob.help) wrapper.append(el("small", {}, knob.help));
    input.addEventListener(knob.type === "range" ? "input" : "change", () => turn(knob, input, label));
    inputs[knob.id] = { input, output, knob, label, wrapper };
    return wrapper;
  }

  function syncInputs() {
    for (const [id, { input, output, knob, label, wrapper }] of Object.entries(inputs)) {
      if (typeof knob.label === "function") label.textContent = knob.label(knobs);
      wrapper.hidden = Boolean(knob.hidden?.(knobs));
      if (input.type === "checkbox") input.checked = knobs[id];
      else input.value = knobs[id];
      if (output) output.textContent = knobs[id];
    }
  }

  const snapshot = () => {
    const step = steps()[index];
    const state = stateAt(def, data, knobs, index);
    return JSON.stringify([step.text(state, knobs, data), step.table(state, knobs, data)]);
  };

  function turn(knob, input, label) {
    const value = input.type === "checkbox" ? input.checked : input.value;
    change(knob, value, () => {
      const shown = knob.type === "toggle" ? (knobs[knob.id] ? "on" : "off")
        : knob.type === "select" ? input.selectedOptions[0].textContent : knobs[knob.id];
      return `${label.textContent} is now ${shown}.`;
    });
  }

  function change(knob, value, message) {
    const before = snapshot();
    stop();
    closeAsk();
    knobs = resolveKnobs(def, { ...knobs, [knob.id]: value });
    broken = null;
    render();
    live.textContent = `${message()} ` +
      (before === snapshot() ? "This step looks the same; other steps may differ." : "This step changed.");
    writeHash();
  }

  function draw(progress = 1) {
    const step = steps()[index];
    const state = stateAt(def, data, knobs, index);
    const node = asTable ? tableNode(step.table(state, knobs, data)).toDOM()
      : step.view(state, knobs, data, progress).toDOM();
    for (const picture of node.matches("svg") ? [node] : node.querySelectorAll('svg[role="img"]')) {
      picture.setAttribute("aria-labelledby", description.id);
    }
    visual.replaceChildren(node);
  }

  function render() {
    const step = steps()[index];
    const state = stateAt(def, data, knobs, index);
    const words = step.text(state, knobs, data);
    syncInputs();
    description.textContent = words.what;
    draw();

    const template = templates.get(step.code || step.id);
    const showCode = tab === "code" && template;
    codeButton.hidden = explainButton.hidden = !template;
    explainButton.setAttribute("aria-pressed", String(!showCode));
    codeButton.setAttribute("aria-pressed", String(Boolean(showCode)));
    tableButton.setAttribute("aria-pressed", String(asTable));
    if (showCode) {
      card.replaceChildren(template.content.cloneNode(true));
      copyButtons(card);
    } else {
      card.replaceChildren(el("dl", {},
        h("dt", {}, "What you see"), h("dd", {}, words.what),
        h("dt", {}, "Under the hood"), h("dd", {}, words.how),
        h("dt", {}, "Why it matters"), h("dd", {}, words.why)));
    }

    const list = steps();
    const last = index === list.length - 1;
    buildDots(list);
    status.textContent = `Step ${index + 1} of ${list.length}: ${step.title}`;
    dots.forEach((dot, i) => (i === index ? dot.setAttribute("aria-current", "step") : dot.removeAttribute("aria-current")));
    back.setAttribute("aria-disabled", String(index === 0));
    next.setAttribute("aria-disabled", String(last));
    done.hidden = !last;
    playButton.hidden = !step.play || asTable || !motionAllowed();
    for (const { step: id, button, action } of actions) {
      button.hidden = id !== step.id;
      button.textContent = typeof action.label === "function" ? action.label(knobs) : action.label;
    }
  }

  function announce() {
    const step = steps()[index];
    live.textContent = `Step ${index + 1} of ${steps().length}: ${step.title}. ${description.textContent}`;
  }

  /** The hash lists only what differs from the defaults (or from the active break's setup). */
  function writeHash() {
    const base = resolveKnobs(def, def.breaks?.find((b) => b.id === broken)?.setup);
    const changed = Object.fromEntries(Object.entries(knobs).filter(([k, v]) => v !== base[k]));
    const hash = formatHash({ id: name, step: index + 1, break: broken, knobs: changed });
    history.replaceState(null, "", hash);
    store?.last(document.body.dataset.page, hash);
    store?.sim(name, index + 1, index === steps().length - 1);
  }

  function stop() {
    if (!frame) return;
    cancelAnimationFrame(frame);
    frame = 0;
  }

  // Play only redraws what `run` already computed; it never changes the state.
  function play() {
    stop();
    if (!motionAllowed()) return;
    let start;
    const tick = (now) => {
      start ??= now;
      const progress = Math.min(1, (now - start) / PLAY_MS);
      draw(progress);
      frame = progress < 1 ? requestAnimationFrame(tick) : 0;
    };
    frame = requestAnimationFrame(tick);
  }

  function go(i) {
    stop();
    closeAsk();
    index = Math.min(Math.max(i, 0), steps().length - 1);
    render();
    announce();
    writeHash();
  }

  function closeAsk() {
    const hadFocus = askBox.contains(document.activeElement);
    asking = false;
    askBox.hidden = true;
    askBox.replaceChildren();
    if (hadFocus) next.focus();
  }

  function forward() {
    const step = steps()[index];
    const key = `${step.id}|${JSON.stringify(knobs)}`;
    const wantsGuess = step.ask && document.documentElement.dataset.guess !== "off" && !guessed.has(key);
    if (asking || !wantsGuess) {
      if (index < steps().length - 1) go(index + 1);
      else closeAsk();
      return;
    }
    stop();
    asking = true;
    guessed.add(key);
    const state = stateAt(def, data, knobs, index);
    const keepGoing = el("button", { hidden: true }, "Continue ▶");
    keepGoing.addEventListener("click", forward);
    const panel = predict({
      prompt: step.ask.prompt,
      options: step.ask.options(state, knobs, data),
      answer: step.ask.answer(state, knobs, data),
      reveal: step.ask.reveal,
      onAnswer: (right) => {
        store?.guess(`${name}/${step.id}`, right ? "right" : "wrong");
        keepGoing.hidden = false;
        keepGoing.focus();
      },
      onSkip: forward,
    });
    askBox.replaceChildren(el("p", { class: "meta" }, "Guess first"), panel, keepGoing);
    askBox.hidden = false;
    askBox.querySelector("button").focus();
  }

  function reset() {
    broken = null;
    guessed.clear();
    go(0);
  }

  back.addEventListener("click", () => go(index - 1));
  next.addEventListener("click", forward);
  restart.addEventListener("click", reset);
  again.addEventListener("click", () => { reset(); next.focus(); });
  playButton.addEventListener("click", play);
  explainButton.addEventListener("click", () => { tab = "explain"; render(); });
  codeButton.addEventListener("click", () => { tab = "code"; render(); });
  const toggleTable = () => { stop(); asTable = !asTable; render(); };
  tableButton.addEventListener("click", toggleTable);

  section.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest("input, select, textarea")) return;
    const action = { ArrowLeft: () => go(index - 1), ArrowRight: forward, Home: reset, t: toggleTable, T: toggleTable }[e.key];
    if (!action) return;
    e.preventDefault();
    action();
  });

  function apply(hash) {
    const wanted = resolveHash(def, hash, data);
    if (!wanted) return;
    stop();
    closeAsk();
    ({ knobs } = wanted);
    index = wanted.step - 1;
    broken = wanted.break;
    render();
    announce();
    section.scrollIntoView();
  }
  addEventListener("hashchange", () => apply(location.hash));

  /** Used by the Break it cards: set the knobs, jump to a step, show the sim. */
  function show(setup, stepId, breakId) {
    stop();
    closeAsk();
    knobs = resolveKnobs(def, setup);
    index = Math.max(0, stepIndex(steps(), stepId));
    broken = breakId;
    render();
    announce();
    writeHash();
    section.scrollIntoView();
    section.focus({ preventScroll: true });
  }

  const cards = breakCards(def, show, store);
  if (cards.length) {
    let holder = document.querySelector(`[data-breaks="${name}"]`);
    if (!holder) {
      holder = el("div", { class: "breaks" });
      section.after(holder);
    }
    holder.append(...cards);
    tryBreak.addEventListener("click", () => {
      holder.scrollIntoView();
      holder.querySelector("button")?.focus({ preventScroll: true });
    });
  }

  render();
  apply(location.hash);
}

/** Predict, run it, what happened, how you'd catch it, fix it (PLAN.md 6.4). */
function breakCards(def, show, store) {
  return (def.breaks || []).map((b) => {
    const key = `${def.id}/${b.id}`;
    const fixedMark = el("p", { class: "meta", hidden: store?.get().breaks[key] !== "fixed" }, "✓ You have fixed this one");
    const root = el("div", { class: "break" }, h("h3", {}, b.title));
    const run = el("button", { hidden: true }, "Run it");
    const fix = el("button", {}, "Fix it");
    const after = el("div", { hidden: true });
    const fixed = el("p", { role: "status" });
    after.append(
      el("p", { class: "problem" }, "⚠ Problem: what happened"),
      el("p", {}, b.symptom), el("p", {}, b.cause),
      el("p", {}, h("strong", {}, "How you'd catch it: "), b.detect),
      fix, fixed);
    const reveal = () => { run.hidden = false; };
    const quiz = predict({ ...b.predict, onAnswer: reveal, onSkip: () => { quiz.hidden = true; reveal(); run.focus(); } });
    run.addEventListener("click", () => {
      after.hidden = false;
      show(b.setup, b.startStep, b.id);
    });
    fix.addEventListener("click", () => {
      fixed.textContent = `✓ Fixed. ${b.fix.text}`;
      fixedMark.hidden = false;
      store?.brk(key, "fixed");
      show({ ...b.setup, ...b.fix.setup }, b.fix.startStep ?? b.startStep, null);
    });
    root.append(fixedMark, quiz, run, after);
    return root;
  });
}
