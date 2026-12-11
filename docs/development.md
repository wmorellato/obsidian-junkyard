# Development

Don't develop in your main vault. Create a separate vault for testing, e.g. `~/vaults/junkyard-dev`.

## Build straight into the test vault

```bash
export OBSIDIAN_VAULT=~/vaults/junkyard-dev
npm run dev     # watch mode: rebuilds on every save
```

When `OBSIDIAN_VAULT` is set, the build writes `main.js` and `styles.css` straight into `$OBSIDIAN_VAULT/.obsidian/plugins/junkyard/`. It also copies `manifest.json` there and adds an empty `.hotreload` file. Without the variable, the build writes into the repo as before. `npm run build` respects it too.

Enable **Junkyard** once under *Settings → Community plugins*. You may need to turn off Restricted mode first.

## Reload on change

Choose one:

- **[Hot Reload](https://github.com/pjeby/hot-reload)** (recommended): install it in the test vault. It watches plugin folders that contain a `.hotreload` file and reloads the plugin whenever `main.js` or `styles.css` changes.
- **Obsidian CLI** (Obsidian 1.12+): after a build, run `obsidian plugin:reload id=junkyard`.
- **By hand:** toggle the plugin off and on, or run *Reload app without saving* from the command palette.

## Previewing the UI without Obsidian

```bash
npm run preview
cd preview/dist && python3 -m http.server 8000
# open http://localhost:8000/index.html?view=lanes&theme=dark
```

The preview mounts the real views on sample data, styled with Obsidian's own `app.css` (read from your Obsidian install; set `OBSIDIAN_ASAR` if it isn't at `/opt/Obsidian/resources/obsidian.asar`). Views: `lanes`, `timeline`, `junkyard`, `task`, `edit`, `pull`, `move`, `color`; themes: `light`, `dark`; pin the date with `today=2026-12-14`. Menus and notices only log to the console.

## Why not a symlink?

You can symlink the repo, or a build folder, into `.obsidian/plugins/junkyard` instead. Hot Reload follows directory symlinks but not file symlinks. Building into the vault keeps `node_modules` out of the vault and works the same on every OS. A symlink on Windows needs an administrator terminal.
