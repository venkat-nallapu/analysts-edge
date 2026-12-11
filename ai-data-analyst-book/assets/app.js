const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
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
  if (e.key === "Escape") results.replaceChildren();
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
