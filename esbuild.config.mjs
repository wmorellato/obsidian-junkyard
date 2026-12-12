import esbuild from "esbuild";
import process from "process";
import builtins from "builtin-modules";
import esbuildSvelte from "esbuild-svelte";
import { sveltePreprocess } from "svelte-preprocess";
import fs from "node:fs";
import path from "node:path";

const prod = process.argv[2] === "production";

// Set OBSIDIAN_VAULT to a test vault to build straight into its plugin folder (see docs/development.md).
const vault = process.env.OBSIDIAN_VAULT;
const { id } = JSON.parse(fs.readFileSync("manifest.json", "utf8"));
const outdir = vault ? path.join(vault, ".obsidian", "plugins", id) : ".";
if (vault) {
  if (!fs.existsSync(path.join(vault, ".obsidian"))) {
    console.error(`OBSIDIAN_VAULT=${vault} is not a vault (no .obsidian folder).`);
    process.exit(1);
  }
  fs.mkdirSync(outdir, { recursive: true });
  fs.copyFileSync("manifest.json", path.join(outdir, "manifest.json"));
  // Marker file the Hot Reload plugin looks for: reload when main.js or styles.css change.
  fs.writeFileSync(path.join(outdir, ".hotreload"), "");
  console.log(`Building into ${outdir}`);
}

const context = await esbuild.context({
  entryPoints: { main: "src/main.ts", styles: "src/styles.css" },
  outdir,
  bundle: true,
  external: ["obsidian", "electron", "@codemirror/*", "@lezer/*", ...builtins],
  format: "cjs",
  target: "es2022",
  logLevel: "info",
  sourcemap: prod ? false : "inline",
  treeShaking: true,
  minify: prod,
  conditions: ["svelte", "browser"],
  // sql.js ships the WASM binary separately; we inline it so the plugin is a single file.
  loader: { ".wasm": "binary" },
  plugins: [
    esbuildSvelte({
      compilerOptions: { css: "injected", dev: !prod },
      filterWarnings: (w) => w.code !== "state_referenced_locally",
      preprocess: sveltePreprocess(),
    }),
  ],
});

if (prod) {
  await context.rebuild();
  process.exit(0);
} else {
  await context.watch();
}
