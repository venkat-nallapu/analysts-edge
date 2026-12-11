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

$("#menu").onclick = () => document.body.classList.toggle("open");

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
  if (e.key === "Escape") { results.replaceChildren(); showSettings(false); }
});

$$(".q button").forEach((b) => (b.onclick = () => {
  b.classList.add(b.dataset.ok === "1" ? "right" : "wrong");
  b.parentElement.querySelector(".why").hidden = false;
}));

if ($("#card")) {
  const cards = window.BOOK.cards;
  let i = 0;
  const show = (answer) => {
    const c = cards[i];
    $("#card").innerHTML = c ? `<p><strong>${c.q}</strong></p>${answer ? `<p>${c.a}</p>` : ""}` : "No cards yet.";
    $("#count").textContent = cards.length ? `Card ${i + 1} of ${cards.length} · Chapter ${c.n}` : "";
  };
  $("#flip").onclick = () => show(true);
  $("#next").onclick = () => { i = (i + 1) % (cards.length || 1); show(false); };
  show(false);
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
