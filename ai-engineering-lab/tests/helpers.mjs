// Loads every simulation with its real data files, without a browser.
import { existsSync, readdirSync, readFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
export const readJson = (path) => JSON.parse(readFileSync(new URL(path, root), "utf8"));
export const exists = (path) => existsSync(new URL(path, root));

export async function loadSims() {
  const files = readdirSync(new URL("src/sims/", root)).filter((f) => f.endsWith(".js")).sort();
  return Promise.all(files.map(async (file) => {
    const { default: def } = await import(new URL(`src/sims/${file}`, root));
    const data = Object.fromEntries((def.data || []).map((path) => [path, readJson(`data/${path}`)]));
    return { name: file.slice(0, -3), def, data };
  }));
}
