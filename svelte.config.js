import { sveltePreprocess } from "svelte-preprocess";

export default {
  preprocess: sveltePreprocess(),
  // Views and modals receive their props (ctx, date, task) once at mount and never get new ones,
  // so reading them at the top of a component is intended.
  warningFilter: (w) => w.code !== "state_referenced_locally",
};
