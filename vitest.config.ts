import { readFileSync } from "node:fs";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [
    svelte({ configFile: false, compilerOptions: { dev: true }, onwarn: (w, h) => w.code !== "state_referenced_locally" && h(w) }),
    {
      // Mirrors esbuild's `binary` loader: importing a .wasm file yields its bytes.
      name: "wasm-binary",
      enforce: "pre",
      load(id) {
        if (!id.endsWith(".wasm")) return null;
        const b64 = readFileSync(id).toString("base64");
        return `export default Uint8Array.from(Buffer.from("${b64}", "base64"));`;
      },
    },
  ],
  resolve: {
    alias: { obsidian: fileURLToPath(new URL("./tests/ui/obsidianStub.ts", import.meta.url)) },
    conditions: ["browser"],
  },
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
    // Run sql.js through Vite so the .wasm import above is handled.
    server: { deps: { inline: [/sql\.js/] } },
  },
});
