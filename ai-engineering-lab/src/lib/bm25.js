// BM25 keyword scoring (k1 = 1.2, b = 0.75).

export const STOP_WORDS = new Set(("a an and are as at be but by can do does for get have how i if in is it " +
  "my of on or so the to what you").split(" "));

export const terms = (text) => (text.toLowerCase().match(/[a-z0-9-]+/g) || []).filter((t) => !STOP_WORDS.has(t));

/** One score per text, in the same order. */
export function bm25(query, texts, { k1 = 1.2, b = 0.75 } = {}) {
  const docs = texts.map(terms);
  const average = docs.reduce((s, d) => s + d.length, 0) / (docs.length || 1) || 1;
  const wanted = [...new Set(terms(query))];
  const idf = new Map(wanted.map((t) => {
    const n = docs.filter((d) => d.includes(t)).length;
    return [t, Math.log(1 + (docs.length - n + 0.5) / (n + 0.5))];
  }));
  return docs.map((d) => wanted.reduce((score, t) => {
    const count = d.filter((x) => x === t).length;
    if (!count) return score;
    return score + idf.get(t) * (count * (k1 + 1)) / (count + k1 * (1 - b + b * d.length / average));
  }, 0));
}
