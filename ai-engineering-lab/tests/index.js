// Node 22 does not search a directory given to `node --test`; it runs this file instead.
const { readdirSync } = require("node:fs");
const { join } = require("node:path");
const { pathToFileURL } = require("node:url");

for (const file of readdirSync(__dirname).filter((f) => f.endsWith(".test.mjs")).sort()) {
  import(pathToFileURL(join(__dirname, file)));
}
