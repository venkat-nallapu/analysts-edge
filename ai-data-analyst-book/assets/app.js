const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const save = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const load = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
let read = [];
try { read = JSON.parse(localStorage.getItem("read") || "[]"); } catch {}

function paintProgress() {
  $$("nav a[data-ch]").forEach((a) => a.classList.toggle("read", read.includes(+a.dataset.ch)));
  $$("[data-part]").forEach((el) => {
    const ns = el.dataset.part.split(",").map(Number);
    el.textContent = `${ns.filter((n) => read.includes(n)).length}/${ns.length}`;
  });
}
$$("[data-done]").forEach((box) => {
  const n = +box.dataset.done;
  box.checked = read.includes(n);
  box.onchange = () => {
    read = box.checked ? [...read, n] : read.filter((x) => x !== n);
    try { localStorage.setItem("read", JSON.stringify(read)); } catch {}
    paintProgress();
  };
});
paintProgress();

// Contents: a drop-down on phones, a sidebar you can hide on wider screens.
const menu = $("#menu"), root = document.documentElement;
const narrow = matchMedia("(max-width: 860px)");
const contentsShown = () => (narrow.matches ? document.body.classList.contains("open") : root.dataset.nav !== "hidden");
function showContents(show) {
  if (narrow.matches) document.body.classList.toggle("open", show);
  else {
    if (show) delete root.dataset.nav;
    else root.dataset.nav = "hidden";
    save("nav", show ? "" : "hidden");
  }
  menu.setAttribute("aria-expanded", show);
  if (show) centreContents();
}
// Scroll the sidebar (not the page) so the current chapter is in view.
function centreContents() {
  const nav = $("nav"), here = $("nav a.here");
  if (here) nav.scrollTop = here.offsetTop - nav.clientHeight / 3;
}
if (!$("nav details[open]")) {
  let n = 1;
  try { n = JSON.parse(load("last")).n; } catch {}
  const link = $(`nav a[data-ch="${n}"]`);
  if (link) link.parentElement.open = true;
}
menu.onclick = () => showContents(!contentsShown());
narrow.addEventListener("change", () => menu.setAttribute("aria-expanded", contentsShown()));
menu.setAttribute("aria-expanded", contentsShown());
centreContents();

const search = $("#search"), results = $("#results");
search.oninput = () => {
  const q = search.value.trim().toLowerCase();
  results.replaceChildren();
  if (q.length < 2) return;
  const hits = window.BOOK.index.filter((c) => (c.t + " " + c.x).toLowerCase().includes(q));
  for (const c of hits.slice(0, 10)) {
    const at = Math.max(0, c.x.toLowerCase().indexOf(q) - 40);
    const a = document.createElement("a");
    a.href = `ch${String(c.n).padStart(2, "0")}.html`;
    a.textContent = `${c.n}. ${c.t}`;
    const s = document.createElement("small");
    s.textContent = c.x.slice(at, at + 120);
    a.append(s);
    results.append(a);
  }
  if (!hits.length) {
    const a = document.createElement("a");
    a.textContent = "No matches";
    results.append(a);
  }
};
document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === "k") { e.preventDefault(); search.focus(); }
  if (e.key === "Escape") {
    results.replaceChildren();
    showSettings(false);
    if (narrow.matches) showContents(false);
  }
  const typing = e.target.closest("input:not([type=checkbox]), select, textarea");
  if (e.key === "f" && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) showContents(!contentsShown());
});

// Quizzes: one try per question, marked in words, with a score and a retry.
$$(".quiz").forEach((quiz) => {
  const questions = [...quiz.querySelectorAll(".q")];
  const score = document.createElement("p");
  score.className = "score";
  score.setAttribute("role", "status");
  quiz.append(score);
  const mark = (button, cls, label) => {
    button.classList.add(cls);
    const span = document.createElement("span");
    span.className = "mark";
    span.textContent = label;
    button.append(span);
  };
  const reset = () => {
    score.replaceChildren();
    questions.forEach((q) => {
      delete q.dataset.picked;
      q.querySelector(".why").hidden = true;
      q.querySelectorAll("button").forEach((b) => {
        b.classList.remove("right", "wrong");
        b.removeAttribute("aria-disabled");
        const old = b.querySelector(".mark");
        if (old) old.remove();
      });
    });
    questions[0].querySelector("button").focus();
  };
  questions.forEach((q) => q.querySelectorAll("button").forEach((b) => (b.onclick = () => {
    if (q.dataset.picked) return;
    const correct = b.dataset.ok === "1";
    q.dataset.picked = correct ? "right" : "wrong";
    if (correct) mark(b, "right", "✓ Correct");
    else {
      mark(b, "wrong", "✗ Your answer");
      mark(q.querySelector('button[data-ok="1"]'), "right", "✓ Correct answer");
    }
    q.querySelectorAll("button").forEach((x) => x.setAttribute("aria-disabled", "true"));
    q.querySelector(".why").hidden = false;
    if (questions.every((x) => x.dataset.picked)) {
      const right = questions.filter((x) => x.dataset.picked === "right").length;
      const again = document.createElement("button");
      again.textContent = "Try again";
      again.onclick = reset;
      score.replaceChildren(`${right} of ${questions.length} correct `, again);
    }
  })));
});

// Copy button on every code block.
$$("main pre").forEach((pre) => {
  const box = document.createElement("div");
  box.className = "code";
  pre.replaceWith(box);
  const button = document.createElement("button");
  button.className = "copy";
  button.textContent = "Copy";
  button.onclick = async () => {
    try {
      await navigator.clipboard.writeText(pre.textContent);
      button.textContent = "Copied";
    } catch {
      getSelection().selectAllChildren(pre);
      button.textContent = "Press Ctrl+C";
    }
    setTimeout(() => (button.textContent = "Copy"), 2000);
  };
  box.append(pre, button);
});

// Flashcards: "Again" brings a card back a few cards later, "Got it" removes it.
// The deck is saved, so you carry on where you stopped.
if ($("#card")) {
  const cards = window.BOOK.cards;
  const from = $("#from");
  let deck, shown = false;
  const matching = (ch) => cards.map((c, i) => i).filter((i) => !ch || cards[i].n === ch);
  const fresh = (ch) => ({ ch, size: cards.length, queue: matching(ch), total: matching(ch).length });
  try { deck = JSON.parse(load("deck")); } catch {}
  // A rebuilt book can renumber cards, so an old saved deck is dropped.
  if (!deck || deck.size !== cards.length || !Array.isArray(deck.queue)) deck = fresh(0);
  from.value = deck.ch;

  const show = () => {
    const c = cards[deck.queue[0]];
    $("#card").innerHTML = c
      ? `<p><strong>${c.q}</strong></p>${shown ? `<p>${c.a}</p>` : ""}`
      : `<p><strong>Deck done.</strong></p><p>You got all ${deck.total} cards. Press “Start over” to go again.</p>`;
    $("#count").textContent = c ? `${deck.queue.length} left of ${deck.total} · Chapter ${c.n}` : "";
    $("#flip").hidden = !c || shown;
    $("#again").hidden = $("#got").hidden = !c || !shown;
    $("#next").hidden = !c;
    save("deck", JSON.stringify(deck));
  };
  const move = (to) => {
    const id = deck.queue.shift();
    if (id === undefined) return;
    if (to !== null) deck.queue.splice(Math.min(to, deck.queue.length), 0, id);
    shown = false;
    show();
  };
  const flip = () => { shown = true; show(); };
  const restart = (ch) => { deck = fresh(ch); shown = false; show(); };
  $("#flip").onclick = flip;
  $("#got").onclick = () => move(null);
  $("#again").onclick = () => move(4);
  $("#next").onclick = () => move(deck.queue.length);
  from.onchange = () => restart(+from.value);
  $("#restart").onclick = () => restart(deck.ch);
  $("#shuffle").onclick = () => {
    const q = deck.queue;
    for (let i = q.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [q[i], q[j]] = [q[j], q[i]];
    }
    shown = false;
    show();
  };
  document.addEventListener("keydown", (e) => {
    if (e.target.closest("input, select, textarea") || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === " " && !e.target.closest("button, a, summary") && !shown) { e.preventDefault(); flip(); }
    if (e.key === "ArrowRight") { e.preventDefault(); move(shown ? null : deck.queue.length); }
    if (e.key === "ArrowLeft" && shown) { e.preventDefault(); move(4); }
  });
  show();
}

// Reading settings: theme and text size, remembered in this browser.
const aa = $("#aa"), settings = $("#settings");
function showSettings(open) {
  settings.hidden = !open;
  aa.setAttribute("aria-expanded", open);
}
function paintSettings() {
  $$("#settings [data-set]").forEach((group) => {
    const current = document.documentElement.dataset[group.dataset.set] || "";
    group.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.v === current));
  });
}
aa.onclick = () => showSettings(settings.hidden);
$$("#settings button").forEach((b) => (b.onclick = () => {
  const key = b.parentElement.dataset.set;
  if (b.dataset.v) document.documentElement.dataset[key] = b.dataset.v;
  else delete document.documentElement.dataset[key];
  save(key, b.dataset.v);
  paintSettings();
}));
document.addEventListener("click", (e) => {
  if (!settings.hidden && !e.target.closest("#settings, #aa")) showSettings(false);
});
paintSettings();

// Chapter pages: progress bar, time left, current section, and saving your place.
const toc = $("#toc");
if (toc) {
  const chapter = +document.body.dataset.chapter;
  const minutes = +toc.dataset.min;
  const links = $$("#toc a");
  const headings = links.map((a) => document.getElementById(a.hash.slice(1)));
  const wide = matchMedia("(min-width: 1280px)");
  const fit = () => (toc.open = wide.matches);
  wide.addEventListener("change", fit);
  fit();
  links.forEach((a) => a.addEventListener("click", () => { if (!wide.matches) toc.open = false; }));

  const update = () => {
    const end = document.documentElement.scrollHeight - innerHeight;
    const done = end > 0 ? Math.min(1, Math.max(0, scrollY / end)) : 1;
    $("#progress").style.width = `${done * 100}%`;
    const left = Math.ceil(minutes * (1 - done));
    $("#left").textContent = left ? `· ${left} min left` : "· done";
    let now = -1;
    headings.forEach((h, i) => { if (h.getBoundingClientRect().top < 130) now = i; });
    links.forEach((a, i) => a.classList.toggle("here", i === now));
    const here = links[now];
    if (here && toc.open) {
      // Keep the current section visible inside a long list, without moving the page.
      const list = here.closest("ul");
      list.scrollTop = here.offsetTop - list.offsetTop - list.clientHeight / 2;
    }
    return now;
  };
  let waiting = false;
  addEventListener("scroll", () => {
    if (waiting) return;
    waiting = true;
    requestAnimationFrame(() => {
      waiting = false;
      const h = headings[update()];
      save("last", JSON.stringify({ n: chapter, id: h ? h.id : "", section: h ? h.textContent : "" }));
    });
  }, { passive: true });
  update();
}

// Home page: one button back to where you stopped.
const resume = $("#continue");
if (resume) {
  let last = null;
  try { last = JSON.parse(load("last")); } catch {}
  const found = last && window.BOOK.index.find((c) => c.n === last.n);
  if (found) {
    const a = document.createElement("a");
    a.href = `ch${String(last.n).padStart(2, "0")}.html${last.id ? "#" + last.id : ""}`;
    a.textContent = `Continue: ${last.section || `Chapter ${found.n}. ${found.t}`}`;
    resume.append(a);
    resume.hidden = false;
  }
}
