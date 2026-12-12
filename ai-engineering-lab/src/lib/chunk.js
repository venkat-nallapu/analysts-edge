// Cutting a document into chunks. Each chunk is a slice of the original: {start, end, text}.

/** Sentence slices that together cover the whole text; trailing spaces stay with their sentence. */
export function sentences(text) {
  const out = [];
  const end = /[.!?]+["')\]]*\s+/g;
  let start = 0;
  for (let m = end.exec(text); m; m = end.exec(text)) {
    out.push([start, end.lastIndex]);
    start = end.lastIndex;
  }
  if (start < text.length) out.push([start, text.length]);
  return out;
}

function fixed(from, to, size, overlap) {
  const out = [];
  const step = Math.max(1, size - Math.round(size * overlap));
  for (let start = from; start < to; start += step) {
    out.push([start, Math.min(to, start + size)]);
    if (start + size >= to) break;
  }
  return out;
}

/** Whole sentences packed up to `size`. Overlap repeats trailing sentences that fit in size × overlap. */
function bySentence(text, size, overlap) {
  const units = sentences(text).flatMap(([a, b]) => (text.slice(a, b).trimEnd().length > size ? fixed(a, b, size, 0) : [[a, b]]));
  const length = (a, b) => text.slice(a, b).trimEnd().length;
  const out = [];
  let first = 0;
  while (first < units.length) {
    let last = first;
    while (last + 1 < units.length && length(units[first][0], units[last + 1][1]) <= size) last++;
    out.push([units[first][0], units[last][1]]);
    if (last === units.length - 1) break;
    let next = last + 1;
    while (next - 1 > first && length(units[next - 1][0], units[last][1]) <= size * overlap) next--;
    first = next;
  }
  return out;
}

export function chunk(text, { size = 200, overlap = 0, split = "sentences" } = {}) {
  const ranges = split === "characters" ? fixed(0, text.length, size, overlap) : bySentence(text, size, overlap);
  return ranges.map(([start, end]) => ({ start, end, text: text.slice(start, end) }));
}
