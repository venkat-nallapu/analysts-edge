// Small SVG charts that return virtual nodes. chartTable() gives each one its table view.
// Series colours are assigned in a fixed order (s1..s5) and never cycled; every value is
// also written as text, and hovering a mark shows it.
import { h, svg, text, wrap } from "./svg.js";

const WIDTH = 340;
export const MAX_SERIES = 5;
const format = (spec) => spec.format || ((n) => `${n.toLocaleString("en-IN")}${spec.unit ? ` ${spec.unit}` : ""}`);
const round = (n) => Math.round(n * 10) / 10;
const sum = (list) => list.reduce((a, b) => a + b, 0);
const tip = (content) => h("title", {}, content);

function series(i) {
  if (i >= MAX_SERIES) throw new Error(`a chart has at most ${MAX_SERIES} series; group the rest as "Other"`);
  return `s${i + 1}`;
}

/** A bar with a rounded data end and a square baseline. */
function barPath(x, y, width, height, cls, label) {
  const w = Math.max(1, round(width));
  const r = Math.min(4, w);
  return h("path", { d: `M${x} ${y}h${w - r}q${r} 0 ${r} ${r}v${height - 2 * r}q0 ${r} ${-r} ${r}h${-(w - r)}z`, class: cls }, tip(label));
}

/** Names with a colour key, wrapped into rows. Returns [nodes, height]. */
function legend(names, top) {
  let x = 0, y = top;
  const nodes = names.map((name, i) => {
    const w = 26 + name.length * 7.5;
    if (x + w > WIDTH && x > 0) { x = 0; y += 20; }
    const node = h("g", {},
      h("rect", { x: x + 2, y: y + 3, width: 12, height: 12, rx: 3, class: series(i) }),
      text(x + 19, y + 14, name));
    x += w;
    return node;
  });
  return [nodes, y + 20 - top];
}

/** Horizontal bars: {items: [{label, value}], unit?, format?}. One series. */
export function bar(spec, progress = 1) {
  const show = format(spec);
  const max = Math.max(1, ...spec.items.map((d) => d.value));
  const rows = spec.items.map((d, i) => {
    const y = i * 40;
    const width = (d.value / max) * 250 * progress;
    return h("g", {},
      text(2, y + 14, d.label),
      barPath(2, y + 20, width, 12, "s1", `${d.label}: ${show(d.value)}`),
      text(round(Math.max(1, width)) + 9, y + 31, show(d.value), { class: "quiet" }));
  });
  return svg(spec.items.length * 40 + 4, rows);
}

/** Lines: {x: [labels], series: [{name, values}], format?}. Zero-based, one axis. */
export function line(spec, progress = 1) {
  const show = format(spec);
  const max = Math.max(1e-9, ...spec.series.flatMap((s) => s.values));
  const left = 46, right = 320, top = 14, bottom = 164;
  const last = Math.max(1, spec.x.length - 1);
  const px = (i) => round(left + (i / last) * (right - left));
  const py = (v) => round(bottom - (v / max) * (bottom - top));
  const grid = [0, 0.5, 1].map((f) => h("g", {},
    h("line", { x1: left, y1: py(max * f), x2: right, y2: py(max * f), class: f ? "grid" : "axis" }),
    text(left - 6, py(max * f) + 5, show(Math.round(max * f * 100) / 100), { "text-anchor": "end", class: "quiet" })));
  const upto = Math.max(1, Math.ceil(progress * spec.x.length));
  const lines = spec.series.map((s, k) => {
    const values = s.values.slice(0, upto);
    return h("g", {},
      h("polyline", { points: values.map((v, i) => `${px(i)},${py(v)}`).join(" "), class: `line ${series(k)}` }),
      values.map((v, i) => h("g", {},
        i === values.length - 1 ? h("circle", { cx: px(i), cy: py(v), r: 4, class: `${series(k)} gap` }) : null,
        h("circle", { cx: px(i), cy: py(v), r: 12, class: "hit" }, tip(`${s.name}, ${spec.x[i]}: ${show(v)}`)))));
  });
  const ends = [
    text(left, bottom + 18, spec.x[0], { class: "quiet" }),
    text(right, bottom + 18, spec.x[spec.x.length - 1], { "text-anchor": "end", class: "quiet" }),
  ];
  const [key, keyHeight] = spec.series.length > 1
    ? legendForLines(spec.series.map((s) => `${s.name}: ${show(s.values[s.values.length - 1])}`), bottom + 28)
    : [[text(2, bottom + 40, `${spec.series[0].name}: ${show(spec.series[0].values.at(-1))}`)], 22];
  return svg(bottom + 28 + keyHeight, grid, lines, ends, key);
}

/** One legend row per line, keyed by the line's dash pattern, with the final value. */
function legendForLines(labels, top) {
  const nodes = labels.map((label, i) => h("g", {},
    h("line", { x1: 2, y1: top + i * 20 + 9, x2: 30, y2: top + i * 20 + 9, class: `line ${series(i)}` }),
    text(36, top + i * 20 + 14, label)));
  return [nodes, labels.length * 20 + 2];
}

/** Stacked horizontal bars: {series: [names], items: [{label, parts: [numbers]}]}. */
export function stackedBar(spec, progress = 1) {
  const show = format(spec);
  const max = Math.max(1, ...spec.items.map((d) => sum(d.parts)));
  const [key, keyHeight] = legend(spec.series, 0);
  const rows = spec.items.map((d, i) => {
    const y = keyHeight + 8 + i * 40;
    let x = 2;
    const parts = d.parts.map((value, k) => {
      const w = (value / max) * 330 * progress;
      const node = h("rect", { x: round(x), y: y + 20, width: round(w), height: 14, class: `${series(k)} gap` },
        tip(`${d.label}, ${spec.series[k]}: ${show(value)}`));
      x += w;
      return node;
    });
    return h("g", {}, text(2, y + 14, `${d.label}: ${show(sum(d.parts))}`), parts);
  });
  return svg(keyHeight + 8 + spec.items.length * 40 + 4, key, rows);
}

/** The context window: {limit, segments: [{label, tokens}]}. What is left over is "Room left". */
export function tokenBudget(spec) {
  const used = sum(spec.segments.map((s) => s.tokens));
  const room = spec.limit - used;
  const scale = 332 / Math.max(spec.limit, used, 1);
  let x = 4;
  const parts = spec.segments.map((s, i) => {
    const w = s.tokens * scale;
    const node = h("rect", { x: round(x), y: 24, width: round(w), height: 26, class: `${series(i)} gap` },
      tip(`${s.label}: ${s.tokens.toLocaleString("en-IN")} tokens`));
    x += w;
    return node;
  });
  const rows = [...spec.segments, { label: "Room left", tokens: Math.max(0, room) }].map((s, i) => {
    const y = 66 + i * 22;
    return h("g", {},
      h("rect", { x: 4, y, width: 14, height: 14, rx: 3, class: i < spec.segments.length ? series(i) : "room" }),
      text(26, y + 12, s.label),
      text(336, y + 12, s.tokens.toLocaleString("en-IN"), { "text-anchor": "end" }));
  });
  const over = room < 0;
  return svg(66 + rows.length * 22 + 4,
    text(4, 16, over ? `⚠ Problem: ${(-room).toLocaleString("en-IN")} tokens too many`
      : `${used.toLocaleString("en-IN")} of ${spec.limit.toLocaleString("en-IN")} tokens used`,
      over ? { class: "problem" } : {}),
    room > 0 ? h("rect", { x: round(x), y: 24, width: round(room * scale), height: 26, class: "room" }) : null,
    parts,
    over ? h("line", { x1: round(4 + spec.limit * scale), y1: 20, x2: round(4 + spec.limit * scale), y2: 56, class: "flow" }) : null,
    rows);
}

const MARKERS = [
  (x, y, cls) => h("circle", { cx: x, cy: y, r: 5, class: `${cls} gap` }),
  (x, y, cls) => h("rect", { x: x - 5, y: y - 5, width: 10, height: 10, class: `${cls} gap` }),
  (x, y, cls) => h("path", { d: `M${x} ${y - 6}l6 11h-12z`, class: `${cls} gap` }),
  (x, y, cls) => h("path", { d: `M${x} ${y - 7}l7 7l-7 7l-7 -7z`, class: `${cls} gap` }),
  (x, y, cls) => h("path", { d: `M${x - 6} ${y - 4}h12l-6 11z`, class: `${cls} gap` }),
];

/** Scatter: {xLabel, yLabel, points: [{x, y, label?, group?}], groups?: [names]}. */
export function scatter(spec) {
  const xs = spec.points.map((p) => p.x), ys = spec.points.map((p) => p.y);
  const range = (list) => {
    const low = Math.min(0, ...list);
    return [low, Math.max(...list) - low || 1];
  };
  const [x0, xSpan] = range(xs), [y0, ySpan] = range(ys);
  const left = 34, right = 320, top = 28, bottom = 196;
  const marks = spec.points.map((p) => {
    const x = round(left + ((p.x - x0) / xSpan) * (right - left));
    const y = round(bottom - ((p.y - y0) / ySpan) * (bottom - top));
    const group = p.group ?? 0;
    return h("g", {},
      tip(`${p.label ? `${p.label}: ` : ""}${spec.xLabel} ${p.x}, ${spec.yLabel} ${p.y}`),
      MARKERS[group](x, y, series(group)),
      p.label ? text(x > 250 ? x - 9 : x + 9, y + 5, p.label, x > 250 ? { "text-anchor": "end" } : {}) : null,
      h("circle", { cx: x, cy: y, r: 12, class: "hit" }));
  });
  const key = (spec.groups || []).map((name, i) => h("g", {},
    MARKERS[i](10, bottom + 46 + i * 20, series(i)),
    text(24, bottom + 51 + i * 20, name)));
  return svg(bottom + 34 + key.length * 20 + 4,
    h("line", { x1: left, y1: top, x2: left, y2: bottom, class: "axis" }),
    h("line", { x1: left, y1: bottom, x2: right, y2: bottom, class: "axis" }),
    text(2, 16, `↑ ${spec.yLabel}`, { class: "quiet" }),
    text(right, bottom + 20, `${spec.xLabel} →`, { "text-anchor": "end", class: "quiet" }),
    text(left - 6, bottom + 5, String(y0), { "text-anchor": "end", class: "quiet" }),
    marks, key);
}

/** A long list of values between 0 and 1, such as the numbers of a vector. */
export function vectorBars(names, values) {
  return svg(names.length * 19 + 4, names.map((name, i) => {
    const y = i * 19 + 2;
    const w = round(Math.max(0, values[i]) * 180);
    return h("g", {},
      text(92, y + 13, name, { "text-anchor": "end" }),
      h("rect", { x: 100, y: y + 1, width: w || 1, height: 14, rx: 3, class: w ? "s1" : "other" }, tip(`${name}: ${values[i].toFixed(2)}`)),
      text(106 + w, y + 13, values[i].toFixed(2), { class: w ? "" : "quiet" }));
  }));
}

/**
 * Points on a 2D map: [{x, y, label, title, picked}]. `star` is one more point with rays
 * to the points listed in `star.to`. Labels carry identity, so no colour key is needed.
 */
export function pointMap(points, { star } = {}) {
  const all = star ? [...points, star] : points;
  const span = (list) => [Math.min(...list), Math.max(...list) - Math.min(...list) || 1];
  const [x0, xs] = span(all.map((p) => p.x)), [y0, ys] = span(all.map((p) => p.y));
  const px = (p) => round(18 + ((p.x - x0) / xs) * 304);
  const py = (p) => round(238 - ((p.y - y0) / ys) * 216);
  const dots = [...points].sort((a, b) => Number(Boolean(a.picked)) - Number(Boolean(b.picked))).map((p) =>
    h("g", {}, tip(p.title),
      h("circle", { cx: px(p), cy: py(p), r: 12, class: `shape${p.picked ? " picked" : ""}` }),
      text(px(p), py(p) + 5, p.label, { "text-anchor": "middle" })));
  const rays = star ? star.to.map((p) => h("line", { x1: px(star), y1: py(star), x2: px(p), y2: py(p), class: "flow active" })) : [];
  return svg(256, rays, dots,
    star ? h("g", {}, tip(star.title), text(px(star), py(star) + 9, "★", { "text-anchor": "middle", class: "star" })) : null);
}

/** Lines of wrapped text from (x, y). Returns [nodes, height]. */
export function paragraph(content, x, y, { width = 44, step = 18, attrs = {} } = {}) {
  const lines = wrap(content, width);
  return [lines.map((line, i) => text(x, y + 13 + i * step, line, attrs)), lines.length * step];
}

/** Running totals for a waterfall: {start: {label, value}, steps: [{label, delta}], endLabel}. */
function waterfallRows(spec) {
  let total = spec.start.value;
  const rows = [{ label: spec.start.label, from: 0, to: total, delta: null, total }];
  for (const step of spec.steps) {
    const next = total + step.delta;
    rows.push({ label: step.label, from: Math.min(total, next), to: Math.max(total, next), delta: step.delta, total: next });
    total = next;
  }
  rows.push({ label: spec.endLabel || "Total", from: 0, to: total, delta: null, total });
  return rows;
}

const signed = (show, n) => `${n > 0 ? "+" : n < 0 ? "−" : "±"}${show(Math.abs(n))}`;

export function waterfall(spec, progress = 1) {
  const show = format(spec);
  const rows = waterfallRows(spec);
  const max = Math.max(1, ...rows.map((r) => r.to));
  const scale = 332 / max;
  const upto = Math.max(1, Math.ceil(progress * rows.length));
  const nodes = rows.slice(0, upto).map((r, i) => {
    const y = i * 40;
    const value = r.delta === null ? show(r.total) : signed(show, r.delta);
    return h("g", {},
      text(2, y + 14, r.label),
      text(336, y + 14, value, { "text-anchor": "end", class: "strong" }),
      h("rect", { x: round(2 + r.from * scale), y: y + 20, width: Math.max(2, round((r.to - r.from) * scale)), height: 12, rx: 3,
        class: r.delta === null ? "s1" : r.delta > 0 ? "s2" : "s3" }, tip(`${r.label}: ${value}`)));
  });
  return svg(rows.length * 40 + 4, nodes);
}

export function chartTable(kind, spec) {
  const show = format(spec);
  const caption = spec.caption || "Chart data";
  if (kind === "bar") return { caption, columns: ["Item", "Value"], rows: spec.items.map((d) => [d.label, show(d.value)]) };
  if (kind === "line") {
    return { caption, columns: ["Point", ...spec.series.map((s) => s.name)],
      rows: spec.x.map((x, i) => [String(x), ...spec.series.map((s) => show(s.values[i]))]) };
  }
  if (kind === "stackedBar") {
    return { caption, columns: ["Item", ...spec.series, "Total"],
      rows: spec.items.map((d) => [d.label, ...d.parts.map(show), show(sum(d.parts))]) };
  }
  if (kind === "tokenBudget") {
    const room = spec.limit - sum(spec.segments.map((s) => s.tokens));
    return { caption, columns: ["Part", "Tokens"],
      rows: [...spec.segments.map((s) => [s.label, s.tokens.toLocaleString("en-IN")]),
        [room < 0 ? "Over the limit" : "Room left", Math.abs(room).toLocaleString("en-IN")]] };
  }
  if (kind === "scatter") {
    return { caption, columns: ["Point", "Group", spec.xLabel, spec.yLabel],
      rows: spec.points.map((p, i) => [p.label || String(i + 1), spec.groups?.[p.group ?? 0] || "All", String(p.x), String(p.y)]) };
  }
  if (kind === "waterfall") {
    return { caption, columns: ["Step", "Change", "Total"],
      rows: waterfallRows(spec).map((r) => [r.label, r.delta === null ? "" : signed(show, r.delta), show(r.total)]) };
  }
  throw new Error(`unknown chart: ${kind}`);
}
