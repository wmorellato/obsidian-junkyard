import type { App } from "obsidian";
import PullForm from "../components/PullForm.svelte";
import type { JunkyardContext } from "../context";
import { formatDate } from "../format";
import { SvelteModal } from "./svelteModal";

export class PullModal extends SvelteModal<{ ctx: JunkyardContext; date: string; presetTags?: string[] }> {
  constructor(app: App, ctx: JunkyardContext, date: string, presetTags?: string[]) {
    super(app, `Pull into ${formatDate(date, "dddd D MMM")}`, PullForm, { ctx, date, presetTags });
  }
}
