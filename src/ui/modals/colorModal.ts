import type { App } from "obsidian";
import ColorForm from "../components/ColorForm.svelte";
import type { JunkyardContext } from "../context";
import { formatDate } from "../format";
import { SvelteModal } from "./svelteModal";

export class ColorModal extends SvelteModal<{ ctx: JunkyardContext; date: string }> {
  constructor(app: App, ctx: JunkyardContext, date: string) {
    super(app, `Colour for ${formatDate(date, "dddd D MMM")}`, ColorForm, { ctx, date });
  }
}
