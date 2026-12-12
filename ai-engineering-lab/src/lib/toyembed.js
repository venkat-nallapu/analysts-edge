// A toy embedding with 20 named "meaning" dimensions, looked up in a small word list.

export const words = (text) => text.toLowerCase().match(/[a-z0-9]+(?:-[a-z0-9]+)*/g) || [];

/** Unit vector (or all zeros). Two-word phrases are matched before single words. */
export function embed(text, lexicon) {
  const vector = lexicon.dimensions.map(() => 0);
  const list = words(text);
  const add = (entry) => {
    for (const [name, weight] of Object.entries(entry)) vector[lexicon.dimensions.indexOf(name)] += weight;
  };
  for (let i = 0; i < list.length; i++) {
    const phrase = i + 1 < list.length && lexicon.words[`${list[i]} ${list[i + 1]}`];
    if (phrase) {
      add(phrase);
      i++;
    } else if (Object.hasOwn(lexicon.words, list[i])) add(lexicon.words[list[i]]);
  }
  const length = Math.hypot(...vector);
  return length ? vector.map((v) => v / length) : vector;
}

export const cosine = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0);
export const isZero = (vector) => vector.every((v) => v === 0);

/** Two principal components by power iteration. Returns {project(vector) -> [x, y]}. */
export function pca(vectors) {
  const size = vectors[0].length;
  const mean = Array.from({ length: size }, (_, i) => vectors.reduce((s, v) => s + v[i], 0) / vectors.length);
  const centred = vectors.map((v) => v.map((x, i) => x - mean[i]));
  const components = [];
  for (let c = 0; c < 2; c++) {
    let axis = Array.from({ length: size }, (_, i) => Math.sin(i + 1 + c * 7)); // fixed start: same picture every time
    for (let round = 0; round < 200; round++) {
      let next = Array(size).fill(0);
      for (const row of centred) {
        const along = cosine(row, axis);
        for (let i = 0; i < size; i++) next[i] += along * row[i];
      }
      for (const found of components) {
        const along = cosine(next, found);
        next = next.map((x, i) => x - along * found[i]);
      }
      const length = Math.hypot(...next) || 1;
      axis = next.map((x) => x / length);
    }
    const biggest = axis.reduce((best, x) => (Math.abs(x) > Math.abs(best) ? x : best), 0);
    components.push(biggest < 0 ? axis.map((x) => -x) : axis);
  }
  return { project: (v) => components.map((axis) => cosine(v.map((x, i) => x - mean[i]), axis)) };
}
