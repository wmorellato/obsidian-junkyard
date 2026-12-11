// Builds the preview harness into preview/dist. Obsidian's own app.css is extracted from the local
// install (not committed: it's Obsidian's file) so the views render with real theme variables.
import esbuild from "esbuild";
import esbuildSvelte from "esbuild-svelte";
import { sveltePreprocess } from "svelte-preprocess";
import { extractFile } from "@electron/asar";
import fs from "node:fs";

const out = "preview/dist";
fs.mkdirSync(out, { recursive: true });
const asar = process.env.OBSIDIAN_ASAR ?? "/opt/Obsidian/resources/obsidian.asar";
if (fs.existsSync(asar)) fs.writeFileSync(`${out}/app.css`, extractFile(asar, "app.css"));
else console.warn(`No Obsidian install at ${asar}; set OBSIDIAN_ASAR. The preview will lack Obsidian's styles.`);

await esbuild.build({
  entryPoints: { preview: "preview/main.ts", styles: "src/styles.css" },
  outdir: out,
  bundle: true,
  format: "esm",
  target: "es2022",
  conditions: ["svelte", "browser"],
  alias: { obsidian: "./preview/obsidian.ts" },
  loader: { ".wasm": "binary" },
  logLevel: "warning",
  plugins: [esbuildSvelte({ compilerOptions: { css: "injected" }, preprocess: sveltePreprocess(), filterWarnings: (w) => w.code !== "state_referenced_locally" })],
});

fs.writeFileSync(
  `${out}/index.html`,
  `<!doctype html>
<html><head><meta charset="utf-8"><title>Junkyard preview</title>
<link rel="stylesheet" href="app.css"><link rel="stylesheet" href="styles.css">
<style>html,body{height:100%;margin:0}#app{height:100vh;display:flex;flex-direction:column}#app>.jy-view{flex:1;min-height:0}</style>
</head><body><div id="app"></div><script type="module" src="preview.js"></script></body></html>`,
);
console.log(`Preview built: ${out}/index.html?view=lanes|timeline|junkyard|task|edit|pull|color&theme=light|dark`);
