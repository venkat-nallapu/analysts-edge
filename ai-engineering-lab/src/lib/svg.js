// Virtual nodes: .toDOM() in the browser, .toString() in Node tests.
const SVG_NS = "http://www.w3.org/2000/svg";

const escape = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const present = (v) => v !== null && v !== undefined && v !== false;

class VNode {
  constructor(tag, attrs, children) {
    this.tag = tag;
    this.attrs = attrs;
    this.children = children;
  }

  toString() {
    const attrs = Object.entries(this.attrs)
      .filter(([, v]) => present(v))
      .map(([k, v]) => ` ${k}="${escape(v === true ? "" : v)}"`)
      .join("");
    const inner = this.children.map((c) => (c instanceof VNode ? c.toString() : escape(c))).join("");
    return `<${this.tag}${attrs}>${inner}</${this.tag}>`;
  }

  toDOM(doc = document, inSvg = false) {
    const svgNode = inSvg || this.tag === "svg";
    const el = svgNode ? doc.createElementNS(SVG_NS, this.tag) : doc.createElement(this.tag);
    for (const [k, v] of Object.entries(this.attrs)) {
      if (present(v)) el.setAttribute(k, v === true ? "" : v);
    }
    for (const c of this.children) {
      el.append(c instanceof VNode ? c.toDOM(doc, svgNode && this.tag !== "foreignObject") : doc.createTextNode(String(c)));
    }
    return el;
  }
}

export function h(tag, attrs, ...children) {
  return new VNode(tag, attrs || {}, children.flat(Infinity).filter(present));
}

/** The root of a sim visual. 340 units wide keeps 14-unit text at 13px or more on a 360px screen. */
export function svg(height, ...children) {
  return h("svg", { viewBox: `0 0 340 ${height}`, role: "img", class: "viz" }, ...children);
}

export const text = (x, y, content, attrs = {}) => h("text", { x, y, ...attrs }, content);

/** Split a label into lines of at most `max` characters, never inside a word. */
export function wrap(content, max) {
  const lines = [];
  for (const word of String(content).split(/\s+/)) {
    const last = lines[lines.length - 1];
    if (last !== undefined && last.length + word.length < max) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}

// Shared visual vocabulary (PLAN.md 6.5). `kind` adds classes: user, model, picked, problem.
export const box = (x, y, w, hgt, kind = "") =>
  h("rect", { x, y, width: w, height: hgt, rx: 8, class: `shape ${kind}`.trim() });

/** A document or chunk: a box with a folded corner. */
export const page = (x, y, w, hgt, kind = "") =>
  h("path", {
    d: `M${x} ${y}h${w - 10}l10 10v${hgt - 10}h${-w}z M${x + w - 10} ${y}v10h10`,
    class: `shape ${kind}`.trim(),
  });

export const pill = (x, y, w, content, kind = "") =>
  h("g", {},
    h("rect", { x, y, width: w, height: 26, rx: 13, class: `shape ${kind}`.trim() }),
    text(x + w / 2, y + 18, content, { "text-anchor": "middle", class: "mono" }));

export function arrow(x1, y1, x2, y2, active = false) {
  const a = Math.atan2(y2 - y1, x2 - x1);
  const point = (d) => `${(x2 - 9 * Math.cos(a + d)).toFixed(1)},${(y2 - 9 * Math.sin(a + d)).toFixed(1)}`;
  const on = active ? " active" : "";
  return h("g", { "aria-hidden": "true" },
    h("line", { x1, y1, x2, y2, class: `flow${on}` }),
    h("polygon", { points: `${x2},${y2} ${point(0.45)} ${point(-0.45)}`, class: `head${on}` }));
}

/** A failure: dashed red border plus the words, so colour is never the only signal. */
export const problem = (x, y, w, hgt) =>
  h("g", {},
    h("rect", { x, y, width: w, height: hgt, rx: 8, class: "problem" }),
    text(x + 6, y - 6, "⚠ Problem", { class: "problem" }));
