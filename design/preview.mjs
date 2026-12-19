import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";

const path = (name) => new URL(name, import.meta.url);
const read = (name) => readFileSync(path(name), "utf8");
const packs = ["cache", "rag", "aws"].map((n) =>
  JSON.parse(read("../samples/" + n + ".json")),
);
const families = ["archivo", "schibsted-grotesk", "source-serif-4"];
const base = (f) => "node_modules/@fontsource-variable/" + f + "/";
const fonts = families
  .map((f) => {
    const data = readFileSync(
      path(base(f) + "files/" + f + "-latin-wght-normal.woff2"),
    ).toString("base64");
    return `@font-face{font-family:"${f}";font-weight:200 900;src:url(data:font/woff2;base64,${data}) format("woff2")}`;
  })
  .join("");
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Margin | Three design studies</title>
<style>${fonts}${read("preview.css")}</style></head>
<body><main id="stage"></main><aside id="switch" aria-label="Compare designs"></aside>
<script>const packs=${JSON.stringify(packs).replaceAll("<", "\\u003c")};
${read("visuals.js")}
${read("preview.js")}</script>
<!-- ${families
  .map((f) => read(base(f) + "LICENSE"))
  .join("\n")
  .replaceAll("--", "- -")} -->
</body></html>`;
mkdirSync(path("../.tmp/"), { recursive: true });
writeFileSync(path("../.tmp/compare.html"), html);
if (process.argv.includes("--serve"))
  createServer((req, res) => {
    res.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    });
    res.end(readFileSync(path("../.tmp/compare.html")));
  }).listen(3173, "127.0.0.1");
